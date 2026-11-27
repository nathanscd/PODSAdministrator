import { useEffect, useState } from "react";
import { collection, onSnapshot, query } from "firebase/firestore";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  CheckCircle2,
  LayoutGrid,
  Lock,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { db, auth } from "../../firebase";
import { useAuth } from "../../contexts/AuthContext";
import { Page, Task } from "../../types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@/components/ui/avatar";
import { getTaskAssigneeIds } from "../../hooks/useTodo";
import { useLang } from "../../contexts/LangContext";

interface Props {
  createNewBoard: () => Promise<void>;
  deleteBoard: (
    event: React.MouseEvent,
    id: string,
    title: string,
  ) => Promise<void>;
}

export function TrelloDashboard({ createNewBoard, deleteBoard }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useLang();
  const [pages, setPages] = useState<Page[]>([]);
  const [usersMap, setUsersMap] = useState<
    Record<string, { name: string; photoURL: string | null }>
  >({});
  const [search, setSearch] = useState("");

  useEffect(
    () =>
      onSnapshot(collection(db, "users"), (snapshot) => {
        const map: Record<
          string,
          { name: string; photoURL: string | null }
        > = {};

        snapshot.forEach((item) => {
          const data = item.data();

          map[item.id] = {
            name: data.name || data.displayName || data.email || "Usuário",
            photoURL: data.photoURL || data.urlPhoto || null,
          };
        });

        setUsersMap(map);
      }),
    [],
  );

  useEffect(() => {
    if (!user) return;
    return onSnapshot(query(collection(db, "pages")), (snapshot) => {
      const boards = snapshot.docs
        .map((item) => ({ id: item.id, ...item.data() }) as Page)
        .filter(
          (page) =>
            (page.type === "board" || page.type === "kanban" || !page.type) &&
            (page.ownerId === user.uid || page.isPublic),
        )
        .sort(
          (a, b) => (b.updatedAt?.seconds || 0) - (a.updatedAt?.seconds || 0),
        );
      setPages(boards);
    });
  }, [user]);

  const visibleBoards = pages.filter((page) =>
    page.title?.toLowerCase().includes(search.toLowerCase()),
  );
  const myTasks = pages.flatMap((page) =>
    Object.values(page.tasks || {})
      .filter(
        (task) =>
          !!user?.uid &&
          getTaskAssigneeIds(task).includes(user.uid) &&
          task.status !== "done",
      )
      .map((task) => ({ task, page })),
  );
  const completed = pages.reduce(
    (total, page) =>
      total +
      Object.values(page.tasks || {}).filter((task) => task.status === "done")
        .length,
    0,
  );

  const countTasks = (page: Page) => Object.keys(page.tasks || {}).length;
  const countDone = (page: Page) =>
    Object.values(page.tasks || {}).filter((task) => task.status === "done")
      .length;
  const progress = (page: Page) => {
    const total = countTasks(page);
    return total ? Math.round((countDone(page) / total) * 100) : 0;
  };
  const dateLabel = (value: any) =>
    value?.seconds
      ? new Date(value.seconds * 1000).toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "short",
        })
      : "Sem data";

  return (
    <main className="relative min-h-[calc(100vh-72px)] bg-background px-4 py-7 md:px-8">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-primary/[0.07] to-transparent" />
      <div className="relative mx-auto max-w-[1600px]">
        <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <Badge variant="secondary" className="mb-3 rounded-md">
              <LayoutGrid className="mr-1.5 h-3 w-3 text-primary" /> Espaço de
              trabalho
            </Badge>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
              Quadros
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Organize projetos, acompanhe entregas e mantenha o time alinhado.
            </p>
          </div>
          <Button
            onClick={createNewBoard}
            size="lg"
            className="gap-2 rounded-xl shadow-lg shadow-primary/15"
          >
            <Plus className="h-4 w-4" /> Novo quadro
          </Button>
        </header>

        <section className="mb-8 grid gap-3 sm:grid-cols-3">
          <Card className="rounded-2xl border-border/70 py-4">
            <CardContent className="flex items-center gap-3 px-4">
              <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
                <LayoutGrid className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {pages.length}
                </p>
                <p className="text-xs text-muted-foreground">Quadros ativos</p>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-border/70 py-4">
            <CardContent className="flex items-center gap-3 px-4">
              <div className="rounded-xl bg-amber-500/10 p-2.5 text-amber-500">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {myTasks.length}
                </p>
                <p className="text-xs text-muted-foreground">
                  Atribuídas a você
                </p>
              </div>
            </CardContent>
          </Card>
          <Card className="rounded-2xl border-border/70 py-4">
            <CardContent className="flex items-center gap-3 px-4">
              <div className="rounded-xl bg-emerald-500/10 p-2.5 text-emerald-500">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-2xl font-semibold tabular-nums">
                  {completed}
                </p>
                <p className="text-xs text-muted-foreground">Concluídas</p>
              </div>
            </CardContent>
          </Card>
        </section>

        {myTasks.length > 0 && (
          <section className="mb-8">
            <div className="mb-3 flex items-end justify-between">
              <div>
                <h2 className="font-semibold">Suas próximas tarefas</h2>
                <p className="text-xs text-muted-foreground">
                  Itens pendentes atribuídos a você
                </p>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {myTasks.slice(0, 4).map(({ task, page }) => (
                <Link
                  key={`${page.id}-${task.id}`}
                  to={`/todo/${page.id}`}
                  className="group rounded-xl border border-border/70 bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <Badge variant="outline" className="rounded-md text-[10px]">
                      {page.title}
                    </Badge>
                    <span className="text-xs text-primary opacity-0 transition-opacity group-hover:opacity-100">
                      Abrir →
                    </span>
                  </div>
                  <p className="line-clamp-2 text-sm font-medium">
                    {task.content}
                  </p>
                  {task.description && (
                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                      {task.description}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        <section>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-semibold">
              Todos os quadros{" "}
              <span className="ml-1 text-sm font-normal text-muted-foreground">
                {visibleBoards.length}
              </span>
            </h2>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar quadros..."
                className="h-10 pl-9"
              />
            </div>
          </div>

          {visibleBoards.length === 0 ? (
            <Card className="rounded-2xl border-dashed py-16 text-center">
              <CardContent>
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted">
                  <LayoutGrid className="h-5 w-5 text-muted-foreground" />
                </div>
                <h3 className="font-semibold">Nenhum quadro encontrado</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Crie um quadro para começar seu próximo projeto.
                </p>
                <Button onClick={createNewBoard} className="mt-5 gap-2">
                  <Plus className="h-4 w-4" /> Criar quadro
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {visibleBoards.map((page) => {
                const owner =
                  page.ownerId === user?.uid
                    ? "Você"
                    : usersMap[page.ownerId]?.name || "Usuário";
                const memberIds = [
                  ...new Set(
                    Object.values(page.tasks || {}).flatMap((task) =>
                      getTaskAssigneeIds(task),
                    ),
                  ),
                ];
                const members = memberIds.slice(0, 3);
                return (
                  <Card
                    key={page.id}
                    className="group relative rounded-2xl border-border/70 py-0 transition-all hover:-translate-y-1 hover:border-primary/35 hover:shadow-xl"
                  >
                    <Link to={`/todo/${page.id}`} className="block p-5">
                      <div className="mb-5 flex items-start justify-between">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={page.isPublic ? "default" : "secondary"}
                            className="rounded-md text-[10px]"
                          >
                            <Lock className="mr-1 h-3 w-3" />
                            {page.isPublic ? "Público" : "Privado"}
                          </Badge>
                        </div>
                        {page.ownerId === user?.uid && (
                          <button
                            onClick={(event) =>
                              deleteBoard(event as any, page.id, page.title)
                            }
                            className="rounded-lg p-1.5 text-muted-foreground opacity-0 hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                            title="Excluir quadro"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      <h3 className="mb-2 line-clamp-2 text-lg font-semibold leading-snug group-hover:text-primary">
                        {page.title || t.todoDashboard.untitled}
                      </h3>
                      <p className="mb-5 text-xs text-muted-foreground">
                        Criado por {owner}
                      </p>
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Progresso</span>
                        <span className="font-medium tabular-nums">
                          {progress(page)}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${progress(page)}%` }}
                        />
                      </div>
                      <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                        <div className="flex items-center gap-1">
                          <AvatarGroup>
                            {members.map((id) => {
                              const member = usersMap[id];

                              return (
                                <Avatar size="sm" key={id}>
                                  <AvatarImage
                                    src={member?.photoURL || undefined}
                                    alt={member?.name || "Usuário"}
                                  />

                                  <AvatarFallback className="bg-muted text-[9px]">
                                    {member?.name
                                      ? member.name
                                          .split(" ")
                                          .map((part) => part[0])
                                          .slice(0, 2)
                                          .join("")
                                          .toUpperCase()
                                      : "?"}
                                  </AvatarFallback>
                                </Avatar>
                              );
                            })}
                            {memberIds.length > 3 && (
                              <Avatar size="sm">
                                <AvatarFallback className="bg-muted text-[9px]">
                                  +{memberIds.length - 3}
                                </AvatarFallback>
                              </Avatar>
                            )}
                          </AvatarGroup>
                          {members.length === 0 && (
                            <span className="text-xs text-muted-foreground">
                              Sem membros
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {dateLabel(page.updatedAt)}
                        </div>
                      </div>
                    </Link>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
