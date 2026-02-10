import { NextRequest, NextResponse } from "next/server"
import { db } from "@/db"
import { scenarios } from "@/db/schema"
import {
  generateAdversarialScenarios,
  generateScenariosForCategories,
  type AdversarialScenarioInput,
} from "@/lib/adversarial/scenario-generator"
import { type AdversarialCategory } from "@/lib/adversarial/persona-library"

/**
 * POST /api/adversarial/generate
 *
 * Generate adversarial test scenarios from persona IDs or categories.
 *
 * Request body:
 *   {
 *     personaIds?: string[]           // Specific persona IDs to generate from
 *     categories?: AdversarialCategory[]  // Or generate from all personas in these categories
 *     baseScenarioId?: string         // Optional: merge with existing scenario
 *     agentId?: string                // Optional: context for generation
 *     includeBaseline?: boolean       // Include non-adversarial baseline (default: false)
 *     autoSave?: boolean              // Save scenarios to database (default: false)
 *   }
 *
 * Response:
 *   {
 *     scenarios: GeneratedScenario[]
 *     savedScenarioIds?: string[]     // If autoSave=true
 *     baseScenario?: { id: string, name: string }
 *   }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}))

    const {
      personaIds,
      categories,
      baseScenarioId,
      agentId,
      includeBaseline = false,
      autoSave = false,
    } = body

    // Validate input: must provide either personaIds or categories
    if (!personaIds && !categories) {
      return NextResponse.json(
        { error: "Must provide either personaIds or categories" },
        { status: 400 }
      )
    }

    if (personaIds && categories) {
      return NextResponse.json(
        { error: "Cannot provide both personaIds and categories" },
        { status: 400 }
      )
    }

    // Generate scenarios
    let result

    if (categories) {
      // Generate from categories
      result = await generateScenariosForCategories(
        categories as AdversarialCategory[],
        {
          baseScenarioId,
          includeBaseline,
        }
      )
    } else {
      // Generate from specific persona IDs
      const input: AdversarialScenarioInput = {
        personaIds,
        baseScenarioId,
        agentId,
        includeBaseline,
      }

      result = await generateAdversarialScenarios(input)
    }

    // Auto-save if requested
    let savedScenarioIds: string[] | undefined

    if (autoSave && result.scenarios.length > 0) {
      // Remove adversarialCategory and difficulty fields (not in DB schema)
      const scenariosToInsert = result.scenarios.map(
        ({ adversarialCategory, difficulty, ...scenario }) => scenario
      )

      const createdScenarios = await db
        .insert(scenarios)
        .values(scenariosToInsert)
        .returning()

      savedScenarioIds = createdScenarios.map((s) => s.id)
    }

    return NextResponse.json({
      scenarios: result.scenarios,
      savedScenarioIds,
      baseScenario: result.baseScenario,
    })
  } catch (error) {
    console.error("Error generating adversarial scenarios:", error)

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate adversarial scenarios",
      },
      { status: 500 }
    )
  }
}

/**
 * GET /api/adversarial/generate
 *
 * Get available adversarial personas and categories for generation.
 *
 * Response:
 *   {
 *     categories: Array<{
 *       id: AdversarialCategory
 *       name: string
 *       description: string
 *       personaCount: number
 *     }>
 *     totalPersonas: number
 *   }
 */
export async function GET() {
  try {
    const { getCategories, getCategoryInfo } = await import(
      "@/lib/adversarial/persona-library"
    )

    const categories = getCategories()

    const categoryInfo = categories.map((category) => {
      const info = getCategoryInfo(category)
      return {
        id: category,
        ...info,
      }
    })

    const totalPersonas = categoryInfo.reduce(
      (sum, cat) => sum + cat.personaCount,
      0
    )

    return NextResponse.json({
      categories: categoryInfo,
      totalPersonas,
    })
  } catch (error) {
    console.error("Error fetching adversarial persona info:", error)

    return NextResponse.json(
      { error: "Failed to fetch persona information" },
      { status: 500 }
    )
  }
}
