import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowUpRight,
  Book,
  CalendarClock,
  CardSim,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Database,
  Earth,
  FileSearch,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  Phone,
  Plus,
  Presentation,
  Search,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { collection, onSnapshot } from "firebase/firestore";
import {
  Button as AriaButton,
  Calendar as AriaCalendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  Heading,
} from "react-aria-components";
import { getLocalTimeZone, today } from "@internationalized/date";
import PageTransition from "../components/PageTransition";
import { useAuth } from "../contexts/AuthContext";
import { useDashboard } from "../hooks/useDashboard";
import { useWorkspace } from "../hooks/useWorkspace";
import { useTitle } from "../hooks/useTitle";
import { db } from "../firebase";
import { cn } from "../lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "../components/ui/avatar";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "../components/ui/chart";
import { Input } from "../components/ui/input";
import { Progress } from "../components/ui/progress";
import { ScrollArea } from "../components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../components/ui/pagination";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import PodsCard from "@/components/PODSCard";

type TeamUser = {
  id: string;
  name: string;
  email: string;
  photoURL?: string;
};

const quickLinks = [
  { label: "Comparação", path: "/comparacao", icon: Upload },
  { label: "SharePoint", path: "https://hexingbrasil.sharepoint.com/sites/MSSD/TechSales", icon: Database, external: true },
  { label: "Quadros", path: "/todo", icon: Plus },
  { label: "Changelog", path: "/changelog", icon: FileSearch },
  { label: "Cloud (ORCAS)", path: "/ambients", icon: Earth },
  { label: "Documentos", path: "/documentos", icon: FileText },
  { label: "Arquivos conectados", path: "/documents", icon: FolderOpen },
  { label: "Apresentações", path: "/apresentacoes", icon: Presentation },
  { label: "Planilhas", path: "/planilhas", icon: FileSpreadsheet },
  { label: "Amostras", path: "/amostras", icon: Folder },
  { label: "SIM Cards", path: "/chips", icon: CardSim },
  { label: "Testbooks", path: "/testbooks", icon: Book },
  { label: "Equipments Track", path: "/tracking-equipments", icon: Phone },
  { label: "Pesquisa e notícias", path: "/pesquisas", icon: Search },
];

const statusChartConfig = {
  value: { label: "Oportunidades", color: "var(--chart-1)" },
} satisfies ChartConfig;

const utilityChartConfig = {
  value: { label: "Total", color: "var(--chart-2)" },
} satisfies ChartConfig;

function initials(name?: string) {
  return (name || "U")
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function TeamCalendar() {
  return (
    <AriaCalendar aria-label="Calendário" className="w-full">
      <div className="flex items-center justify-between pb-3">
        <AriaButton
          slot="previous"
          className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)] outline-none transition hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <ChevronLeft className="size-4" />
        </AriaButton>
        <Heading className="text-sm font-semibold text-[var(--foreground)] capitalize" />
        <AriaButton
          slot="next"
          className="inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--background)] text-[var(--muted-foreground)] outline-none transition hover:bg-[var(--muted)] hover:text-[var(--foreground)] focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <ChevronRight className="size-4" />
        </AriaButton>
      </div>
      <CalendarGrid className="w-full border-separate border-spacing-1">
        <CalendarGridHeader>
          {(day) => (
            <CalendarHeaderCell className="pb-1 text-center text-[11px] font-medium text-[var(--muted-foreground)]">
              {day}
            </CalendarHeaderCell>
          )}
        </CalendarGridHeader>
        <CalendarGridBody>
          {(date) => (
            <CalendarCell
              date={date}
              className={({ isSelected, isOutsideMonth, isToday, isDisabled }) =>
                cn(
                  "flex size-9 cursor-default items-center justify-center rounded-lg text-sm outline-none transition",
                  "focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                  isOutsideMonth && "text-[var(--muted-foreground)]/40",
                  !isOutsideMonth && !isSelected && "text-[var(--foreground)] hover:bg-[var(--muted)]",
                  isToday && !isSelected && "ring-1 ring-[var(--primary)]/40 text-[var(--primary)]",
                  isSelected && "bg-[var(--primary)] text-[var(--primary-foreground)] font-semibold",
                  isDisabled && "opacity-40",
                )
              }
            />
          )}
        </CalendarGridBody>
      </CalendarGrid>
    </AriaCalendar>
  );
}

export default function Initial() {
  useTitle("PODSAdministrator");
  const navigate = useNavigate();
  const { user } = useAuth();
  const [greeting, setGreeting] = useState("Olá");
  const [teamUsers, setTeamUsers] = useState<TeamUser[]>([]);
  const [teamPage, setTeamPage] = useState(1);
  const TEAM_PAGE_SIZE = 5;

  const { goals, recentLogs, statsData, goalsChartData } = useDashboard();
  const {
    quickTasks,
    usersList,
    newTaskInput,
    setNewTaskInput,
    selectedUserForTask,
    setSelectedUserForTask,
    addFastTask,
    deleteFastTask,
    statusChartData,
    utilityChartData,
    metrics,
    opportunities,
  } = useWorkspace();

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting("Bom dia");
    else if (hour < 18) setGreeting("Boa tarde");
    else setGreeting("Boa noite");
  }, []);

  useEffect(() => {
    return onSnapshot(collection(db, "users"), (snap) => {
      const data = snap.docs.map((d) => {
        const u = d.data() as any;
        return {
          id: d.id,
          name: u.displayName || u.name || "Usuário",
          email: u.email || "Sem email",
          photoURL: u.photoURL || u.photoUrl || undefined,
        } as TeamUser;
      });
      data.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
      setTeamUsers(data);
    });
  }, []);

  const firstName =
    (user as any)?.displayName?.split(" ")?.[0] ||
    (user as any)?.name?.split(" ")?.[0] ||
    "Usuário";
  const todayLabel = new Date().toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const completedGoals = goals.filter((g: any) => g.completed).length;
  const goalsProgress = goals.length ? Math.round((completedGoals / goals.length) * 100) : 0;

  const normalizedStatusData = useMemo(() => {
    return (statusChartData || []).map((item: any, idx: number) => {
      const name = String(item.name || "").toLowerCase();
      const fill = name.includes("good") || name.includes("bom")
        ? "var(--chart-3)"
        : name.includes("attention") || name.includes("aten")
          ? "var(--chart-4)"
          : name.includes("bad") || name.includes("ruim")
            ? "var(--destructive)"
            : ["var(--chart-1)", "var(--chart-2)", "var(--chart-5)"][idx % 3];
      return { ...item, fill };
    });
  }, [statusChartData]);

  const utilityData = useMemo(() => (utilityChartData || []).slice(0, 6), [utilityChartData]);
  const recentOpps = useMemo(() => (opportunities || []).slice(0, 5), [opportunities]);
  const teamTotalPages = Math.max(1, Math.ceil(teamUsers.length / TEAM_PAGE_SIZE));
  const pagedTeamUsers = useMemo(() => {
    const start = (teamPage - 1) * TEAM_PAGE_SIZE;
    return teamUsers.slice(start, start + TEAM_PAGE_SIZE);
  }, [teamUsers, teamPage]);

  useEffect(() => {
    if (teamPage > teamTotalPages) setTeamPage(teamTotalPages);
  }, [teamPage, teamTotalPages]);
  const goalDonutData = useMemo(() => {
    const done = goalsChartData.find((g: any) => String(g.name).toLowerCase().includes("concl"))?.value || 0;
    const pending = goalsChartData.find((g: any) => String(g.name).toLowerCase().includes("pend"))?.value || 0;
    return [
      { name: "Concluídas", value: done, fill: "var(--chart-3)" },
      { name: "Pendentes", value: Math.max(pending, 0), fill: "var(--muted)" },
    ];
  }, [goalsChartData]);

  const metricCards = [
    { title: "Oportunidades", value: metrics?.totalOpps ?? statsData.opportunities, hint: "Pipeline total", icon: TrendingUp },
    { title: "Tarefas rápidas", value: metrics?.activeTasks ?? quickTasks.length, hint: "Ações pendentes", icon: Zap },
    { title: "Tarefas atribuídas", value: metrics?.assignedBoardTasks ?? 0, hint: "Nos quadros", icon: Target },
    { title: "Metas concluídas", value: `${goalsProgress}%`, hint: `${completedGoals}/${goals.length || 0} concluídas`, icon: Activity },
  ];

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-medium text-[var(--muted-foreground)] capitalize">{todayLabel}</p>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
              {greeting}, {firstName}
            </h1>
            <p className="text-sm text-[var(--muted-foreground)]">
              Visão geral do workspace, equipe e prioridades do dia.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="rounded-full px-3 py-1 text-[var(--muted-foreground)]">
              <CalendarClock className="size-3.5" />
              {new Date().toLocaleDateString("pt-BR")}
            </Badge>
            <Button variant="outline" onClick={() => navigate("/task-tracker")}>
              Abrir tracker
              <ArrowUpRight data-icon="inline-end" />
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metricCards.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="bg-[var(--card)]">
                <CardHeader className="pb-2">
                  <CardDescription>{item.title}</CardDescription>
                  <CardAction>
                    <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--primary)]/10 text-[var(--primary)] ring-1 ring-[var(--primary)]/15">
                      <Icon className="size-4" />
                    </div>
                  </CardAction>
                  <CardTitle className="text-2xl font-semibold tracking-tight">{item.value}</CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <p className="text-xs text-[var(--muted-foreground)]">{item.hint}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <div className="grid gap-4 xl:grid-cols-5">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Status das oportunidades</CardTitle>
              <CardDescription>Distribuição do pipeline por saúde</CardDescription>
            </CardHeader>
            <CardContent>
              {normalizedStatusData.length > 0 ? (
                <ChartContainer config={statusChartConfig} className="h-[280px] w-full">
                  <BarChart data={normalizedStatusData} margin={{ left: -12, right: 8, top: 8 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                    <YAxis tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                    <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                      {normalizedStatusData.map((entry: any, index: number) => (
                        <Cell key={`${entry.name}-${index}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ChartContainer>
              ) : (
                <div className="flex h-[280px] items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-sm text-[var(--muted-foreground)]">
                  Sem dados de oportunidades.
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Metas diárias</CardTitle>
              <CardDescription>Progresso geral das metas</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <ChartContainer config={{ done: { label: "Concluídas", color: "var(--chart-3)" }, pending: { label: "Pendentes", color: "var(--muted)" } }} className="mx-auto h-[170px] w-full max-w-[220px]">
                <PieChart>
                  <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
                  <Pie data={goalDonutData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={78} strokeWidth={4}>
                    {goalDonutData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} stroke="var(--card)" />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[var(--muted-foreground)]">Concluídas</span>
                  <span className="font-medium text-[var(--foreground)]">{completedGoals} de {goals.length || 0}</span>
                </div>
                <Progress value={goalsProgress} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Integrações</CardTitle>
              <CardDescription>Integrações com APIs</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-muted p-2 rounded-md font-semibold flex justify-between items-center px-3"><h1>DATATEM API</h1> <div className="bg-green-900 animate-pulse-subtle h-2 w-2 rounded-2xl"></div></div>
              <div className="bg-muted p-2 rounded-md font-semibold flex justify-between items-center px-3"><h1>Pesquisas e notícias API</h1> <div className="bg-green-900 animate-pulse-subtle h-2 w-2 rounded-2xl"></div></div>
            </CardContent>
          </Card>

          <Card className="px-5">
            <PodsCard teamUsers={teamUsers} />
          </Card>

        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Ferramentas rápidas</CardTitle>
              <CardDescription>Acessos diretos para os módulos principais</CardDescription>
              <CardAction>
                <Badge variant="secondary">{quickLinks.length} atalhos</Badge>
              </CardAction>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {quickLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => item.external ? window.open(item.path, "_blank", "noopener,noreferrer") : navigate(item.path)}
                      className="group flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--background)]/40 p-3 text-left transition-all hover:border-[var(--primary)]/30 hover:bg-[var(--primary)]/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[var(--muted)] text-[var(--muted-foreground)] transition-colors group-hover:bg-[var(--primary)]/10 group-hover:text-[var(--primary)]">
                        <Icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[var(--foreground)]">{item.label}</p>
                        <p className="truncate text-[11px] text-[var(--muted-foreground)]">{item.external ? "Externo" : "Abrir módulo"}</p>
                      </div>
                      <ArrowUpRight className="size-4 shrink-0 text-[var(--muted-foreground)] opacity-0 transition-opacity group-hover:opacity-100" />
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Tarefas rápidas</CardTitle>
              <CardDescription>Capture e conclua ações imediatas</CardDescription>
              <CardAction>
                <Badge variant="outline">{quickTasks.length}</Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--background)]/40 p-3">
                <Input
                  value={newTaskInput}
                  onChange={(e) => setNewTaskInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addFastTask()}
                  placeholder="Nova tarefa rápida..."
                  className="h-9 bg-[var(--card)]"
                />
                <div className="flex gap-2">
                  {(() => {
                    const selectedUser = teamUsers.find((u) => u.id === selectedUserForTask);
                    return (
                  <Select value={selectedUserForTask || undefined} onValueChange={(v) => setSelectedUserForTask(v || "")}>
                    <SelectTrigger className="h-auto min-h-9 w-full py-1.5">
                      {selectedUser ? (
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar className="size-7 shrink-0 ring-1 ring-[var(--border)]">
                            <AvatarImage src={(selectedUser as any).photoURL} alt={selectedUser.name} />
                            <AvatarFallback className="bg-[var(--accent)]/10 text-[var(--accent)] text-[10px] font-semibold">
                              {initials(selectedUser.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0 text-left">
                            <p className="truncate text-sm font-medium text-[var(--foreground)] leading-none">{selectedUser.name}</p>
                            <p className="truncate text-[11px] text-[var(--muted-foreground)] mt-0.5">{(selectedUser as any).email || "Sem email"}</p>
                          </div>
                        </div>
                      ) : (
                        <SelectValue placeholder="Para mim" />
                      )}
                    </SelectTrigger>
                    <SelectContent>
                      {teamUsers.map((u) => (
                        <SelectItem key={u.id} value={u.id} className="py-2">
                          <div className="flex items-center gap-2.5">
                            <Avatar className="size-7 ring-1 ring-[var(--border)]">
                              <AvatarImage src={(u as any).photoURL} alt={u.name} />
                              <AvatarFallback className="bg-[var(--accent)]/10 text-[var(--accent)] text-[10px] font-semibold">
                                {initials(u.name)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-[var(--foreground)] leading-none">{u.name}</p>
                              <p className="truncate text-[11px] text-[var(--muted-foreground)] mt-0.5">{(u as any).email || "Sem email"}</p>
                            </div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                    );
                  })()}
                  <Button size="icon" className="size-9 shrink-0 self-center" onClick={addFastTask} aria-label="Adicionar tarefa">
                    <Plus />
                  </Button>
                </div>
              </div>
              <ScrollArea className="h-[260px] pr-2">
                <div className="space-y-2">
                  {quickTasks.length === 0 ? (
                    <div className="flex h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-center text-sm text-[var(--muted-foreground)]">
                      <CheckCircle2 className="mb-2 size-5 text-[var(--chart-3)]" />
                      Tudo em dia
                    </div>
                  ) : (
                    quickTasks.map((task: any) => (
                      <div key={task.id} className="group flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)]/30 p-3">
                        <div className="mt-1 size-2 shrink-0 rounded-full bg-[var(--primary)]/60" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-snug text-[var(--foreground)]">{task.text}</p>
                          {task.assignedName && <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">Para {task.assignedName}</p>}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="shrink-0 text-[var(--muted-foreground)] opacity-0 transition-opacity hover:text-[var(--destructive)] group-hover:opacity-100"
                          onClick={() => deleteFastTask(task.id)}
                          aria-label="Concluir tarefa"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Oportunidades recentes</CardTitle>
              <CardDescription>Últimas oportunidades registradas</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Oportunidade</TableHead>
                    <TableHead>Utilidade</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Prioridade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentOpps.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-24 text-center text-[var(--muted-foreground)]">Nenhuma oportunidade encontrada.</TableCell>
                    </TableRow>
                  ) : (
                    recentOpps.map((opp: any) => (
                      <TableRow key={opp.id}>
                        <TableCell className="max-w-[280px] truncate font-medium">{opp.description || "Sem descrição"}</TableCell>
                        <TableCell className="text-[var(--muted-foreground)]">{opp.utility || "-"}</TableCell>
                        <TableCell><Badge variant="outline" className="rounded-full">{opp.status || "N/A"}</Badge></TableCell>
                        <TableCell className="text-right text-[var(--muted-foreground)]">{opp.priority || "-"}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Equipe</CardTitle>
              <CardDescription>Usuários no sistema</CardDescription>
              <CardAction>
                <Badge variant="secondary" className="gap-1"><Users className="size-3" />{teamUsers.length}</Badge>
              </CardAction>
            </CardHeader>
            <CardContent className="flex min-h-[320px] flex-col p-0">
              <div className="divide-y divide-[var(--border)]">
                {teamUsers.length === 0 ? (
                  <div className="p-6 text-center text-sm text-[var(--muted-foreground)]">Nenhum usuário encontrado.</div>
                ) : (
                  pagedTeamUsers.map((member) => (
                    <div key={member.id} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[var(--muted)]/30">
                      <Avatar className="size-10 ring-1 ring-[var(--border)]">
                        <AvatarImage src={member.photoURL} alt={member.name} />
                        <AvatarFallback className="bg-[var(--primary)]/10 text-[var(--primary)] text-xs font-semibold">
                          {initials(member.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[var(--foreground)]">{member.name}</p>
                        <p className="truncate text-xs text-[var(--muted-foreground)]">{member.email}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
              {teamTotalPages > 1 && (
                <div className="mt-auto border-t border-[var(--border)] px-3 py-3">
                  <Pagination className="mx-0 w-full justify-between">
                    <PaginationContent className="w-full justify-between">
                      <PaginationItem>
                        <PaginationPrevious
                          href="#"
                          text="Anterior"
                          onClick={(e) => { e.preventDefault(); setTeamPage((p) => Math.max(1, p - 1)); }}
                          className={cn(teamPage === 1 && "pointer-events-none opacity-40")}
                        />
                      </PaginationItem>
                      <PaginationItem>
                        <span className="text-xs text-[var(--muted-foreground)]">{teamPage} / {teamTotalPages}</span>
                      </PaginationItem>
                      <PaginationItem>
                        <PaginationNext
                          href="#"
                          text="Próxima"
                          onClick={(e) => { e.preventDefault(); setTeamPage((p) => Math.min(teamTotalPages, p + 1)); }}
                          className={cn(teamPage === teamTotalPages && "pointer-events-none opacity-40")}
                        />
                      </PaginationItem>
                    </PaginationContent>
                  </Pagination>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>Utilitários principais</CardTitle>
              <CardDescription>Concentração de oportunidades por utilidade</CardDescription>
            </CardHeader>
            <CardContent>
              {utilityData.length > 0 ? (
                <ChartContainer config={utilityChartConfig} className="h-[240px] w-full">
                  <AreaChart data={utilityData} margin={{ left: -12, right: 8, top: 8 }}>
                    <defs>
                      <linearGradient id="fillUtility" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--color-value)" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="var(--color-value)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                    <YAxis tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                    <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                    <Area dataKey="value" type="natural" fill="url(#fillUtility)" stroke="var(--color-value)" strokeWidth={2} />
                  </AreaChart>
                </ChartContainer>
              ) : (
                <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-sm text-[var(--muted-foreground)]">
                  Sem dados de utilitários.
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Calendário</CardTitle>
              <CardDescription>Planejamento rápido</CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <div className="w-full max-w-[340px] rounded-xl border border-[var(--border)] bg-[var(--background)]/30 p-3">
                <TeamCalendar />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Atividade recente</CardTitle>
            <CardDescription>Últimas ações registradas no sistema</CardDescription>
          </CardHeader>
          <CardContent>
            {recentLogs.length === 0 ? (
              <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-sm text-[var(--muted-foreground)]">
                Sem atividades recentes.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {recentLogs.map((log: any) => (
                  <div key={log.id} className="flex gap-3 rounded-xl border border-[var(--border)] bg-[var(--background)]/30 p-3">
                    <div className="mt-1 size-2 shrink-0 rounded-full bg-[var(--primary)]" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[var(--foreground)]">{log.action || "Atividade"}</p>
                      <p className="truncate text-xs text-[var(--muted-foreground)]">{log.details || log.userName || "Sistema"}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageTransition>
  );
}









