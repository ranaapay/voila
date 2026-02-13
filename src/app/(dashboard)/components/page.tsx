"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { GlassCard } from "@/components/hardware/glass-card";
import { LcdPanel } from "@/components/hardware/lcd-panel";
import { LcdStrip } from "@/components/hardware/lcd-strip";
import { LedIndicator } from "@/components/hardware/led-indicator";
import { RackModule, RackModuleHeader, RackModuleBody, RackModuleFooter, InfoRow } from "@/components/hardware/rack-module";
import { HardwareButton } from "@/components/hardware/hardware-button";
import { SectionHeading } from "@/components/hardware/section-heading";
import {
  Plus,
  ChevronsUpDown,
  Bold,
  Italic,
  Underline,
  AlertTriangle,
  Terminal,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

// ─── Form schema ─────────────────────────────────────────────

const demoFormSchema = z.object({
  username: z.string().min(2, "Username must be at least 2 characters"),
  email: z.string().email("Please enter a valid email"),
});

type DemoFormValues = z.infer<typeof demoFormSchema>;

// ─── Section wrapper ─────────────────────────────────────────

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border p-6">
      <h3 className="mb-4 text-lg font-semibold">{title}</h3>
      {children}
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────

export default function ComponentsPage() {
  const [collapsibleOpen, setCollapsibleOpen] = useState(false);
  const [dropdownCheckbox1, setDropdownCheckbox1] = useState(true);
  const [dropdownCheckbox2, setDropdownCheckbox2] = useState(false);
  const [dropdownRadio, setDropdownRadio] = useState("comfortable");

  const form = useForm<DemoFormValues>({
    resolver: zodResolver(demoFormSchema),
    defaultValues: { username: "", email: "" },
  });

  function onSubmit(data: DemoFormValues) {
    toast.success(`Submitted: ${data.username} / ${data.email}`);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-light tracking-tight text-[#E0E0E0]">Components</h1>
        <p className="text-[#666]">
          Living style guide — hardware design system + shadcn/ui components.
        </p>
      </div>

      {/* ═══ Hardware Design System ═══════════════════════════ */}
      <div className="space-y-6">
        <SectionHeading>Hardware Design System</SectionHeading>

        {/* Color Palette */}
        <Section title="Color Palette">
          <div className="grid grid-cols-4 md:grid-cols-6 gap-3">
            {[
              { name: "Background", color: "#121214" },
              { name: "Surface 1", color: "#1d1d20" },
              { name: "Surface 2", color: "#252528" },
              { name: "LCD Teal", color: "#6da39e" },
              { name: "LCD Ink", color: "#1a2222" },
              { name: "LCD Dark", color: "#1b2626" },
              { name: "LED Active", color: "#22C55E" },
              { name: "Red Accent", color: "#EF4444" },
              { name: "Text Primary", color: "#E0E0E0" },
              { name: "Text Secondary", color: "#A0A0A0" },
              { name: "Text Muted", color: "#666666" },
              { name: "Border", color: "rgba(255,255,255,0.08)" },
            ].map((c) => (
              <div key={c.name} className="flex flex-col items-center gap-1">
                <div
                  className="w-12 h-12 rounded-lg border border-[rgba(255,255,255,0.1)]"
                  style={{ background: c.color }}
                />
                <span className="text-[9px] text-[#666] uppercase tracking-wider text-center leading-tight">{c.name}</span>
              </div>
            ))}
          </div>
        </Section>

        {/* Glass Cards */}
        <Section title="Glass Card">
          <div className="grid grid-cols-3 gap-4">
            <GlassCard>
              <span className="hw-card-title">Stat Card</span>
              <div className="hw-stat-value mt-2">42</div>
            </GlassCard>
            <GlassCard>
              <span className="hw-card-title">Highlighted</span>
              <div className="hw-stat-value hw-stat-value-highlight mt-2">8.5</div>
            </GlassCard>
            <GlassCard className="!p-0 !min-h-0 overflow-hidden">
              <LcdPanel className="!rounded-2xl h-full p-6">
                <span className="text-[13px] font-semibold uppercase tracking-[0.5px] text-lcd-ink/80">LCD Card</span>
                <div className="text-[36px] font-light text-lcd-ink mt-1 tabular-nums">9.2</div>
                <span className="lcd-badge mt-1">/ 10</span>
              </LcdPanel>
            </GlassCard>
          </div>
        </Section>

        {/* LCD Components */}
        <Section title="LCD Panel & Strip">
          <div className="space-y-4">
            <LcdPanel className="max-w-md">
              <div className="text-lg font-semibold text-lcd-ink">LCD Panel</div>
              <p className="text-[11px] text-lcd-ink/70 mt-1">Teal gradient with scanline overlay</p>
              <div className="flex gap-2 mt-2">
                <span className="lcd-badge">BADGE</span>
                <span className="lcd-badge">LABEL</span>
              </div>
            </LcdPanel>
            <div className="max-w-md space-y-2">
              <LcdStrip label="STATUS" value="ACTIVE" />
              <LcdStrip label="CONVOS" value="05/10" />
              <LcdStrip label="SCORE" value="8.7 / 10" />
              <LcdStrip label="COST" value="$0.0042" />
            </div>
          </div>
        </Section>

        {/* LED Indicators */}
        <Section title="LED Indicators">
          <div className="flex flex-wrap gap-6">
            <LedIndicator status="inactive" label="Inactive" />
            <LedIndicator status="pending" label="Pending" />
            <LedIndicator status="running" label="Running" />
            <LedIndicator status="active" label="Active" />
            <LedIndicator status="completed" label="Completed" />
            <LedIndicator status="failed" label="Failed" />
          </div>
        </Section>

        {/* Hardware Buttons */}
        <Section title="Hardware Buttons">
          <div className="flex flex-wrap gap-3">
            <HardwareButton>
              <Plus className="h-4 w-4" />
              Default
            </HardwareButton>
            <HardwareButton>Action</HardwareButton>
            <HardwareButton>
              <ChevronsUpDown className="h-4 w-4" />
              With Icon
            </HardwareButton>
          </div>
        </Section>

        {/* Rack Module */}
        <Section title="Rack Module">
          <div className="grid grid-cols-2 gap-4">
            <RackModule>
              <RackModuleHeader>
                <span className="text-[15px] font-semibold text-[#E0E0E0]">Module Title</span>
                <LedIndicator status="completed" label="completed" />
              </RackModuleHeader>
              <RackModuleBody>
                <InfoRow label="Agent" value="GPT-4o Voice" />
                <InfoRow label="Score" value={<span className="text-green-500">8.5</span>} />
              </RackModuleBody>
              <RackModuleFooter>
                <LcdStrip label="CONVOS" value="03/05" />
              </RackModuleFooter>
            </RackModule>
            <RackModule>
              <RackModuleHeader>
                <span className="text-[15px] font-semibold text-[#E0E0E0]">Running Module</span>
                <LedIndicator status="running" label="running" />
              </RackModuleHeader>
              <RackModuleBody>
                <InfoRow label="Model" value="GPT-4o-mini" />
                <InfoRow label="Temperature" value="0.7" />
              </RackModuleBody>
            </RackModule>
          </div>
        </Section>

        {/* Section Heading */}
        <Section title="Section Heading">
          <SectionHeading>Example Section Title</SectionHeading>
          <p className="text-[11px] text-[#666]">Teal left border with a gradient fade line extending right.</p>
        </Section>

        {/* Glass Bezel */}
        <Section title="Glass Bezel">
          <div className="glass-bezel max-w-md">
            <p className="text-[13px] text-[#A0A0A0]">Deep inset container used for chart areas and content bezels.</p>
          </div>
        </Section>
      </div>

      {/* ═══ Shadcn UI Components ═════════════════════════════ */}
      <SectionHeading>Shadcn UI Components</SectionHeading>

      {/* ─── Buttons & Badges ─────────────────────────────── */}
      <div className="space-y-6">
        <h2 className="text-xl font-semibold">Buttons &amp; Badges</h2>

        <Section title="Button — Variants">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="default">Default</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="link">Link</Button>
          </div>
        </Section>

        <Section title="Button — Sizes">
          <div className="flex flex-wrap items-center gap-3">
            <Button size="xs">Extra Small</Button>
            <Button size="sm">Small</Button>
            <Button size="default">Default</Button>
            <Button size="lg">Large</Button>
          </div>
        </Section>

        <Section title="Button — Icon Sizes">
          <div className="flex flex-wrap items-center gap-3">
            <Button size="icon-xs">
              <Plus />
            </Button>
            <Button size="icon-sm">
              <Plus />
            </Button>
            <Button size="icon">
              <Plus />
            </Button>
            <Button size="icon-lg">
              <Plus />
            </Button>
          </div>
        </Section>

        <Section title="Badge — Variants">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="default">Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="destructive">Destructive</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="ghost">Ghost</Badge>
            <Badge variant="link">Link</Badge>
          </div>
        </Section>
      </div>

      {/* ─── Form Controls ────────────────────────────────── */}
      <div className="space-y-6">
        <h2 className="text-xl font-semibold">Form Controls</h2>

        <Section title="Input">
          <div className="grid max-w-sm gap-4">
            <Input placeholder="Default input" />
            <Input placeholder="Disabled" disabled />
            <Input placeholder="Invalid" aria-invalid />
          </div>
        </Section>

        <Section title="Label">
          <Label>Default label</Label>
        </Section>

        <Section title="Textarea">
          <div className="grid max-w-sm gap-4">
            <Textarea placeholder="Default textarea" />
            <Textarea placeholder="Disabled" disabled />
            <Textarea placeholder="Invalid" aria-invalid />
          </div>
        </Section>

        <Section title="Select">
          <div className="flex flex-wrap items-start gap-4">
            <Select>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Default size" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectLabel>Fruits</SelectLabel>
                  <SelectItem value="apple">Apple</SelectItem>
                  <SelectItem value="banana">Banana</SelectItem>
                  <SelectItem value="cherry">Cherry</SelectItem>
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>Vegetables</SelectLabel>
                  <SelectItem value="carrot">Carrot</SelectItem>
                  <SelectItem value="potato">Potato</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select>
              <SelectTrigger size="sm" className="w-48">
                <SelectValue placeholder="Small size" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="a">Option A</SelectItem>
                <SelectItem value="b">Option B</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </Section>

        <Section title="Form (react-hook-form + zod)">
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(onSubmit)}
              className="max-w-sm space-y-4"
            >
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input placeholder="johndoe" {...field} />
                    </FormControl>
                    <FormDescription>
                      Your public display name.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input placeholder="john@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button type="submit">Submit</Button>
            </form>
          </Form>
        </Section>
      </div>

      {/* ─── Data Display ─────────────────────────────────── */}
      <div className="space-y-6">
        <h2 className="text-xl font-semibold">Data Display</h2>

        <Section title="Card">
          <Card className="max-w-sm">
            <CardHeader>
              <CardTitle>Card Title</CardTitle>
              <CardDescription>
                Card description goes here with supporting text.
              </CardDescription>
              <CardAction>
                <Button variant="outline" size="sm">
                  Action
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              <p className="text-sm">
                This is the card content area where you can place any content.
              </p>
            </CardContent>
            <CardFooter>
              <Button variant="outline" size="sm">
                Cancel
              </Button>
              <Button size="sm">Save</Button>
            </CardFooter>
          </Card>
        </Section>

        <Section title="Table">
          <Table>
            <TableCaption>A list of sample items.</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Score</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell>Agent Alpha</TableCell>
                <TableCell>
                  <Badge>Completed</Badge>
                </TableCell>
                <TableCell className="text-right">92%</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Agent Beta</TableCell>
                <TableCell>
                  <Badge variant="secondary">Running</Badge>
                </TableCell>
                <TableCell className="text-right">—</TableCell>
              </TableRow>
              <TableRow>
                <TableCell>Agent Gamma</TableCell>
                <TableCell>
                  <Badge variant="destructive">Failed</Badge>
                </TableCell>
                <TableCell className="text-right">45%</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Section>

        <Section title="Alert">
          <div className="space-y-4">
            <Alert>
              <Terminal className="h-4 w-4" />
              <AlertTitle>Default Alert</AlertTitle>
              <AlertDescription>
                This is a default alert with a title and description.
              </AlertDescription>
            </Alert>
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Destructive Alert</AlertTitle>
              <AlertDescription>
                Something went wrong. Please try again later.
              </AlertDescription>
            </Alert>
          </div>
        </Section>

        <Section title="Progress">
          <div className="space-y-3">
            {[0, 25, 50, 75, 100].map((v) => (
              <div key={v} className="flex items-center gap-3">
                <span className="w-8 text-right text-sm text-muted-foreground">
                  {v}%
                </span>
                <Progress value={v} className="flex-1" />
              </div>
            ))}
          </div>
        </Section>

        <Section title="Skeleton">
          <div className="flex items-center gap-4">
            <Skeleton className="h-12 w-12 rounded-full" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <Skeleton className="mt-4 h-24 w-full rounded-lg" />
        </Section>
      </div>

      {/* ─── Overlays & Modals ────────────────────────────── */}
      <div className="space-y-6">
        <h2 className="text-xl font-semibold">Overlays &amp; Modals</h2>

        <Section title="Dialog">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Open Dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Dialog Title</DialogTitle>
                <DialogDescription>
                  This is a dialog description. It provides context about the
                  dialog content.
                </DialogDescription>
              </DialogHeader>
              <p className="text-sm">Dialog body content goes here.</p>
              <DialogFooter>
                <Button variant="outline">Cancel</Button>
                <Button>Confirm</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Section>

        <Section title="Alert Dialog">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline">Open Alert Dialog</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. This will permanently delete your
                  data from our servers.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction variant="destructive">
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </Section>

        <Section title="Sheet">
          <div className="flex flex-wrap gap-3">
            {(["top", "right", "bottom", "left"] as const).map((side) => (
              <Sheet key={side}>
                <SheetTrigger asChild>
                  <Button variant="outline" className="capitalize">
                    {side}
                  </Button>
                </SheetTrigger>
                <SheetContent side={side}>
                  <SheetHeader>
                    <SheetTitle>Sheet — {side}</SheetTitle>
                    <SheetDescription>
                      This sheet opens from the {side}.
                    </SheetDescription>
                  </SheetHeader>
                  <div className="p-4">
                    <p className="text-sm text-muted-foreground">
                      Sheet content goes here.
                    </p>
                  </div>
                </SheetContent>
              </Sheet>
            ))}
          </div>
        </Section>

        <Section title="Dropdown Menu">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">Open Menu</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              <DropdownMenuLabel>My Account</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem>
                  Profile
                  <DropdownMenuShortcut>Ctrl+P</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  Settings
                  <DropdownMenuShortcut>Ctrl+S</DropdownMenuShortcut>
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem
                checked={dropdownCheckbox1}
                onCheckedChange={setDropdownCheckbox1}
              >
                Show toolbar
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem
                checked={dropdownCheckbox2}
                onCheckedChange={setDropdownCheckbox2}
              >
                Show sidebar
              </DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Density</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={dropdownRadio}
                onValueChange={setDropdownRadio}
              >
                <DropdownMenuRadioItem value="compact">
                  Compact
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="comfortable">
                  Comfortable
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="spacious">
                  Spacious
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </Section>
      </div>

      {/* ─── Feedback ─────────────────────────────────────── */}
      <div className="space-y-6">
        <h2 className="text-xl font-semibold">Feedback</h2>

        <Section title="Tooltip">
          <TooltipProvider>
            <div className="flex items-center gap-3">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="icon">
                    <Bold />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Bold</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="icon">
                    <Italic />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Italic</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" size="icon">
                    <Underline />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Underline</TooltipContent>
              </Tooltip>
            </div>
          </TooltipProvider>
        </Section>

        <Section title="Sonner (Toast)">
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => toast.success("Operation completed successfully")}
            >
              Success
            </Button>
            <Button
              variant="outline"
              onClick={() => toast.error("Something went wrong")}
            >
              Error
            </Button>
            <Button
              variant="outline"
              onClick={() => toast.warning("Please review before continuing")}
            >
              Warning
            </Button>
            <Button
              variant="outline"
              onClick={() => toast.info("Here is some information")}
            >
              Info
            </Button>
            <Button
              variant="outline"
              onClick={() => toast.loading("Loading data...")}
            >
              Loading
            </Button>
          </div>
        </Section>
      </div>

      {/* ─── Layout ───────────────────────────────────────── */}
      <div className="space-y-6">
        <h2 className="text-xl font-semibold">Layout</h2>

        <Section title="Separator">
          <div className="space-y-4">
            <div>
              <p className="text-sm">Content above</p>
              <Separator className="my-2" />
              <p className="text-sm">Content below</p>
            </div>
            <div className="flex h-5 items-center gap-4">
              <span className="text-sm">Left</span>
              <Separator orientation="vertical" />
              <span className="text-sm">Middle</span>
              <Separator orientation="vertical" />
              <span className="text-sm">Right</span>
            </div>
          </div>
        </Section>

        <Section title="Tabs — Default">
          <Tabs defaultValue="tab1">
            <TabsList>
              <TabsTrigger value="tab1">Account</TabsTrigger>
              <TabsTrigger value="tab2">Security</TabsTrigger>
              <TabsTrigger value="tab3">Notifications</TabsTrigger>
            </TabsList>
            <TabsContent value="tab1" className="pt-3">
              <p className="text-sm text-muted-foreground">
                Account settings content.
              </p>
            </TabsContent>
            <TabsContent value="tab2" className="pt-3">
              <p className="text-sm text-muted-foreground">
                Security settings content.
              </p>
            </TabsContent>
            <TabsContent value="tab3" className="pt-3">
              <p className="text-sm text-muted-foreground">
                Notification preferences content.
              </p>
            </TabsContent>
          </Tabs>
        </Section>

        <Section title="Tabs — Line Variant">
          <Tabs defaultValue="overview">
            <TabsList variant="line">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
              <TabsTrigger value="reports">Reports</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="pt-3">
              <p className="text-sm text-muted-foreground">
                Overview content with line-style tabs.
              </p>
            </TabsContent>
            <TabsContent value="analytics" className="pt-3">
              <p className="text-sm text-muted-foreground">
                Analytics content with line-style tabs.
              </p>
            </TabsContent>
            <TabsContent value="reports" className="pt-3">
              <p className="text-sm text-muted-foreground">
                Reports content with line-style tabs.
              </p>
            </TabsContent>
          </Tabs>
        </Section>

        <Section title="Collapsible">
          <Collapsible open={collapsibleOpen} onOpenChange={setCollapsibleOpen}>
            <div className="flex items-center gap-2">
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm">
                  <ChevronsUpDown className="h-4 w-4" />
                  <span>
                    {collapsibleOpen ? "Hide" : "Show"} additional info
                  </span>
                </Button>
              </CollapsibleTrigger>
            </div>
            <CollapsibleContent className="mt-2 space-y-2">
              <div className="rounded-md border px-4 py-2 text-sm">
                First collapsible item
              </div>
              <div className="rounded-md border px-4 py-2 text-sm">
                Second collapsible item
              </div>
              <div className="rounded-md border px-4 py-2 text-sm">
                Third collapsible item
              </div>
            </CollapsibleContent>
          </Collapsible>
        </Section>
      </div>
    </div>
  );
}
