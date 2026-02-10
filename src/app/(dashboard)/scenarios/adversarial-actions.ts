"use server"

import { db } from "@/db"
import { scenarios } from "@/db/schema"
import { revalidatePath } from "next/cache"
import {
  generateAdversarialScenarios,
  generateScenariosForCategories,
  type AdversarialScenarioInput,
} from "@/lib/adversarial/scenario-generator"
import {
  type AdversarialCategory,
  type DifficultyLevel,
} from "@/lib/adversarial/persona-library"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface GenerateAdversarialScenariosInput {
  personaIds?: string[]
  categories?: AdversarialCategory[]
  difficulty?: DifficultyLevel[]
  baseScenarioId?: string
  includeBaseline?: boolean
}

export interface ActionResult<T> {
  success: boolean
  data?: T
  error?: string
}

// ---------------------------------------------------------------------------
// Server Actions
// ---------------------------------------------------------------------------

/**
 * Generate and save adversarial scenarios
 */
export async function generateAndSaveAdversarialScenarios(
  input: GenerateAdversarialScenariosInput
): Promise<ActionResult<{ scenarioIds: string[]; count: number }>> {
  try {
    const {
      personaIds,
      categories,
      difficulty,
      baseScenarioId,
      includeBaseline = false,
    } = input

    // Validate input
    if (!personaIds && !categories) {
      return {
        success: false,
        error: "Must provide either persona IDs or categories",
      }
    }

    if (personaIds && categories) {
      return {
        success: false,
        error: "Cannot provide both persona IDs and categories",
      }
    }

    // Generate scenarios
    let result

    if (categories) {
      result = await generateScenariosForCategories(categories, {
        baseScenarioId,
        difficulty,
        includeBaseline,
      })
    } else {
      const generationInput: AdversarialScenarioInput = {
        personaIds: personaIds!,
        baseScenarioId,
        includeBaseline,
      }

      result = await generateAdversarialScenarios(generationInput)
    }

    // Save to database
    if (result.scenarios.length === 0) {
      return {
        success: false,
        error: "No scenarios were generated",
      }
    }

    // Remove adversarialCategory and difficulty fields (not in DB schema)
    const scenariosToInsert = result.scenarios.map(
      ({ adversarialCategory, difficulty, ...scenario }) => scenario
    )

    const createdScenarios = await db
      .insert(scenarios)
      .values(scenariosToInsert)
      .returning()

    const scenarioIds = createdScenarios.map((s) => s.id)

    // Revalidate scenarios page
    revalidatePath("/scenarios")

    return {
      success: true,
      data: {
        scenarioIds,
        count: scenarioIds.length,
      },
    }
  } catch (error) {
    console.error("Error generating adversarial scenarios:", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to generate adversarial scenarios",
    }
  }
}

/**
 * Preview adversarial scenarios without saving
 */
export async function previewAdversarialScenarios(
  input: GenerateAdversarialScenariosInput
): Promise<
  ActionResult<{
    scenarios: Array<{
      name: string
      description: string
      category?: string
      difficulty?: string
    }>
  }>
> {
  try {
    const {
      personaIds,
      categories,
      difficulty,
      baseScenarioId,
      includeBaseline = false,
    } = input

    // Validate input
    if (!personaIds && !categories) {
      return {
        success: false,
        error: "Must provide either persona IDs or categories",
      }
    }

    // Generate scenarios
    let result

    if (categories) {
      result = await generateScenariosForCategories(categories, {
        baseScenarioId,
        difficulty,
        includeBaseline,
      })
    } else {
      const generationInput: AdversarialScenarioInput = {
        personaIds: personaIds!,
        baseScenarioId,
        includeBaseline,
      }

      result = await generateAdversarialScenarios(generationInput)
    }

    // Return preview data
    const scenariosPreviews = result.scenarios.map((s) => ({
      name: s.name,
      description: s.description,
      category: s.adversarialCategory,
      difficulty: s.difficulty,
    }))

    return {
      success: true,
      data: {
        scenarios: scenariosPreviews,
      },
    }
  } catch (error) {
    console.error("Error previewing adversarial scenarios:", error)

    return {
      success: false,
      error:
        error instanceof Error
          ? error.message
          : "Failed to preview adversarial scenarios",
    }
  }
}

/**
 * Get available adversarial categories for UI
 */
export async function getAdversarialCategories(): Promise<
  ActionResult<{
    categories: Array<{
      id: AdversarialCategory
      name: string
      description: string
      personaCount: number
    }>
  }>
> {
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

    return {
      success: true,
      data: {
        categories: categoryInfo,
      },
    }
  } catch (error) {
    console.error("Error fetching adversarial categories:", error)

    return {
      success: false,
      error: "Failed to fetch adversarial categories",
    }
  }
}
