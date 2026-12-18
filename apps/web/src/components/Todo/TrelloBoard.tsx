import React, { useMemo, useState } from "react";
import { DragDropContext, Draggable, Droppable } from "@hello-pangea/dnd";
import {
  AlignLeft,
  CalendarDays,
  Check,
  ChevronDown,
  Circle,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";

import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { Calendar } from "@/components/ui/calendar";
import { Avatar } from "@/components/ui/base/avatar/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Column, Task } from "../../types";
import {
  getTaskAssigneeIds,
  getTaskAssignees,
  type TaskAssignee,
} from "@/hooks/useTodo";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";

interface TrelloBoardProps {
  boardData: {
    tasks: Record<string, Task>;
    columns: Record<string, Column>;
    columnOrder: string[];
  };
  usersList: TaskAssignee[];
  onDragEnd: (result: any) => void;
  addTask: (columnId: string) => void;
  addColumn: () => void;
  updateColumnTitle: (id: string, title: string) => void;
  deleteColumn: (id: string) => void;
  updateTaskDetails: (taskId: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  toggleTaskCompletion: (taskId: string, columnId: string) => void;
  doneColumnId: string;
}

const initials = (name = "") =>
  name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

function ConfirmDelete({
  onCancel,
  onConfirm,
  disabled,
}: {
  onCancel: () => void;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-2 p-2">
      <Label className="text-sm opacity-80">Tem certeza?</Label>
      <p className="mt-1 text-xs">
        Essa ação é <span>irreversível</span>
      </p>
      <div className="mt-2 flex flex-row">
        <Button
          onClick={onCancel}
          disabled={disabled}
          variant="ghost"
          size="xs"
        >
          Cancelar
        </Button>
        <Button
          onClick={onConfirm}
          disabled={disabled}
          variant="destructive"
          size="xs"
        >
          {disabled ? "Deletando..." : "Confirmar"}
        </Button>
      </div>
    </div>
  );
}

export function TrelloBoard({
  boardData,
  usersList,
  onDragEnd,
  addTask,
  addColumn,
  updateColumnTitle,
  deleteColumn,
  updateTaskDetails,
  deleteTask,
  toggleTaskCompletion,
  doneColumnId,
}: TrelloBoardProps) {
  const [search, setSearch] = useState("");
  const [assignee, setAssignee] = useState("all");
  const [assigneeOpen, setAssigneeOpen] = useState(false);
  const [assigneeSearch, setAssigneeSearch] = useState("");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Partial<Task>>({});

  // Confirmação de exclusão (coluna e tarefa)
  const [confirmColumnId, setConfirmColumnId] = useState<string | null>(null);
  const [confirmTaskId, setConfirmTaskId] = useState<string | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const selectedTask = selectedTaskId ? boardData.tasks[selectedTaskId] : null;
  const { user } = useAuth();

  const draftAssigneeIds = getTaskAssigneeIds(draft);
  const selectedAssignees = getTaskAssignees(draft, usersList);
  const filteredUsers = usersList.filter((person) =>
    person.name.toLowerCase().includes(assigneeSearch.trim().toLowerCase()),
  );

  type AssigneeOption = { value: string; label: string };

  const assigneeOptions: AssigneeOption[] = [
    { value: "all", label: "Todas as pessoas" },
    { value: "mine", label: "Atribuídas a mim" },
    { value: "__unassigned__", label: "Sem responsável" },
    ...usersList.map((u) => ({ value: u.id, label: u.name })),
  ];

  const selectedAssignee: AssigneeOption =
    assigneeOptions.find((o) => o.value === assignee) ?? assigneeOptions[0];

  const handleDeleteTask = async (taskId: string) => {
    setDeletingTaskId(taskId);
    setDeleteError(null);

    try {
      await deleteTask(taskId);
      if (selectedTaskId === taskId) setSelectedTaskId(null);
      setConfirmTaskId(null);
    } catch (err) {
      setDeleteError("Erro ao deletar. Tente novamente.");
      console.error(err);
    } finally {
      setDeletingTaskId(null);
    }
  };

  const toggleAssignee = (id: string) => {
    setDraft((current) => {
      const ids = getTaskAssigneeIds(current);
      const nextIds = ids.includes(id)
        ? ids.filter((assignedId) => assignedId !== id)
        : [...ids, id];

      return {
        ...current,
        assignedToIds: nextIds,
        assignedTo: nextIds[0] || "",
      };
    });
  };

  const clearAssignees = () => {
    setDraft((current) => ({
      ...current,
      assignedToIds: [],
      assignedTo: "",
    }));
  };

  const openTask = (task: Task) => {
    setSelectedTaskId(task.id);
    setDraft({
      content: task.content,
      description: task.description || "",
      assignedToIds: getTaskAssigneeIds(task),
      assignedTo: task.assignedTo || "",
      dueDate: task.dueDate || "",
      priority: task.priority || "medium",
    });
    setAssigneeSearch("");
  };

  const saveTask = async () => {
    if (!selectedTaskId) return;
    await updateTaskDetails(selectedTaskId, draft);
    setSelectedTaskId(null);
  };

  const visibleTasks = useMemo(() => {
    const term = search.trim().toLowerCase();
    return Object.values(boardData.tasks).filter((task) => {
      const matchesText =
        !term ||
        task.content.toLowerCase().includes(term) ||
        (task.description || "").toLowerCase().includes(term);
      const assigneeIds = getTaskAssigneeIds(task);
      const matchesAssignee =
        assignee === "all" ||
        (assignee === "__unassigned__"
          ? assigneeIds.length === 0
          : assignee === "mine"
            ? !!user?.uid && assigneeIds.includes(user.uid)
            : assigneeIds.includes(assignee));
      return matchesText && matchesAssignee;
    });
  }, [boardData.tasks, search, assignee, user?.uid]);

  const priorityStyle = (priority = "medium") => {
    if (priority === "high")
      return "border-rose-500/30 bg-rose-500/10 text-rose-500";
    if (priority === "low")
      return "border-sky-500/30 bg-sky-500/10 text-sky-500";
    return "border-amber-500/30 bg-amber-500/10 text-amber-500";
  };

  const priorityOptions = [
    { value: "low", label: "Baixa" },
    { value: "medium", label: "Média" },
    { value: "high", label: "Alta" },
  ] as const;

  type PriorityOption = (typeof priorityOptions)[number];

  const selectedPriority: PriorityOption =
    priorityOptions.find(
      (option) => option.value === ((draft.priority as string) || "medium"),
    ) ?? priorityOptions[1];

  function parseDateOnly(value?: string): Date | undefined {
    if (!value) return undefined;

    const [year, month, day] = value.split("-").map(Number);

    if (!year || !month || !day) return undefined;

    return new Date(year, month - 1, day);
  }

  function formatDateOnly(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }

  const [drawerPortalContainer, setDrawerPortalContainer] =
    useState<HTMLDivElement | null>(null);

  const [datePickerOpen, setDatePickerOpen] = useState(false);

  return (
    <>
      <div className="mb-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="relative w-full xl:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cartões..."
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <Select
            items={assigneeOptions}
            value={selectedAssignee}
            itemToStringValue={(option: AssigneeOption) => option.label}
            onValueChange={(option: AssigneeOption | null) => {
              if (!option) return;
              setAssignee(option.value);
            }}
          >
            <SelectTrigger className="w-[160px] h-8 text-xs font-medium border-none bg-transparent shadow-none focus:ring-0 p-0 text-foreground">
              <SelectValue className="ml-3" placeholder="Todas as pessoas" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              <SelectGroup className="rounded-lg text-xs">
                <SelectItem value="all" className="rounded-lg text-xs">
                  Todas as pessoas
                </SelectItem>
                {usersList.map((u) => (
                  <SelectItem
                    key={u.id}
                    value={u.id}
                    className="rounded-lg text-xs"
                  >
                    {u.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
      </div>

      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="" direction="horizontal" type="column">
          {(provided) => (
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className="flex h-fit gap-4 overflow-x-auto pb-5"
              data-lenis-prevent
            >
              {boardData.columnOrder.map((columnId, index) => {
                const column = boardData.columns[columnId];
                const columnTasks = column.taskIds
                  .map((id) => boardData.tasks[id])
                  .filter(
                    (task) =>
                      task &&
                      visibleTasks.some((visible) => visible.id === task.id),
                  );
                const isDone = columnId === doneColumnId;
                const confirming = confirmColumnId === column.id;

                return (
                  <Draggable
                    key={column.id}
                    draggableId={column.id}
                    index={index}
                  >
                    {(drag) => (
                      <div
                        ref={drag.innerRef}
                        {...drag.draggableProps}
                        className="flex w-[300px] shrink-0 flex-col"
                      >
                        <div
                          {...drag.dragHandleProps}
                          className="mb-3 flex h-11 items-center gap-2 rounded-xl px-2"
                        >
                          <span
                            className={`h-2.5 w-4 rounded-xs ${isDone ? "bg-emerald-500" : "bg-primary"}`}
                          />
                          <input
                            value={column.title}
                            onChange={(e) =>
                              updateColumnTitle(column.id, e.target.value)
                            }
                            className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                          />

                          <DropdownMenu
                            onOpenChange={(open) => {
                              if (!open) setConfirmColumnId(null);
                            }}
                          >
                            <DropdownMenuTrigger
                              render={<Button variant="ghost" />}
                            >
                              <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="w-fit transition-w ease">
                              {confirming && (
                                <div className=" absolute inset-0 z-10 rounded-md bg-black/30 backdrop-blur-[0.6px]" />
                              )}
                              <DropdownMenuGroup>
                                <DropdownMenuLabel>
                                  {column.title}
                                </DropdownMenuLabel>
                                <DropdownMenuItem>Editar</DropdownMenuItem>
                                <DropdownMenuItem>Mover</DropdownMenuItem>
                              </DropdownMenuGroup>
                              <DropdownMenuSeparator />
                              <DropdownMenuGroup>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setConfirmColumnId(column.id);
                                  }}
                                >
                                  Deletar
                                </Button>
                                {confirming && (
                                  <div className="relative z-20">
                                    <ConfirmDelete
                                      onCancel={() => setConfirmColumnId(null)}
                                      onConfirm={() => {
                                        deleteColumn(column.id);
                                        setConfirmColumnId(null);
                                      }}
                                    />
                                  </div>
                                )}
                              </DropdownMenuGroup>
                            </DropdownMenuContent>
                          </DropdownMenu>
                          <Badge variant="secondary" className="rounded-xs">
                            {columnTasks.length}
                          </Badge>
                        </div>

                        <Droppable droppableId={column.id} type="task">
                          {(drop, snapshot) => (
                            <div
                              ref={drop.innerRef}
                              {...drop.droppableProps}
                              className={`flex flex-1 flex-col gap-2 rounded-2xl border p-2 transition-colors ${snapshot.isDraggingOver ? "border-primary/50 bg-primary/5" : "border-border/70 bg-[var(--app-bg)]"}`}
                            >
                              {columnTasks.map((task, taskIndex) => {
                                const taskAssignees = getTaskAssignees(
                                  task,
                                  usersList,
                                );

                                return (
                                  <Draggable
                                    key={task.id}
                                    draggableId={task.id}
                                    index={taskIndex}
                                  >
                                    {(taskDrag, taskSnapshot) => {
                                      const isConfirmingTask =
                                        confirmTaskId === task.id;
                                      const isDeletingTask =
                                        deletingTaskId === task.id;

                                      return (
                                        // O ref e as props do drag ficam no elemento mais externo
                                        <div
                                          ref={taskDrag.innerRef}
                                          {...taskDrag.draggableProps}
                                          {...taskDrag.dragHandleProps}
                                        >
                                          <ContextMenu
                                            onOpenChange={(open) => {
                                              if (!open) {
                                                setConfirmTaskId(null);
                                                setDeleteError(null);
                                              }
                                            }}
                                          >
                                            <ContextMenuTrigger>
                                              <Card
                                                onClick={() => openTask(task)}
                                                className={`group cursor-pointer rounded-xl border-border/70 p-3 bg-[var(--card-bg)] shadow-sm transition-all hover:border-[var(--accent-color)] hover:shadow-md ${
                                                  taskSnapshot.isDragging
                                                    ? "rotate-[1deg] ring-2 ring-primary/30"
                                                    : ""
                                                }`}
                                              >
                                                <div className="bg-green-900 h-2 w-5 rounded-xs mt-2 -mb-2"></div>
                                                <div className="flex flex-row gap-2 items-center">
                                                  <div
                                                    className="min-h-3.5 min-w-3.5 rounded-full hidden border opacity-0 transition-all ease duration-300 translate-x-5 group-hover:translate-x-0 group-hover:flex group-hover:opacity-100 hover:bg-white"
                                                    onClick={(e) =>
                                                      e.stopPropagation()
                                                    }
                                                  />
                                                  <h3
                                                    className={`text-sm leading-snug relative transition-all ease duration-300 group-hover:translate-x-0 ${isDone ? "text-muted-foreground" : ""}`}
                                                  >
                                                    {task.content}
                                                  </h3>
                                                </div>
                                                <div className="w-full p-2 rounded-sm bg-[var(--bg-app)]">
                                                  {task.description && (
                                                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                                      {task.description}
                                                    </p>
                                                  )}
                                                </div>

                                                <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                                                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                    <Badge
                                                      variant="outline"
                                                      className={`rounded-full text-[10px] ${priorityStyle(task.priority)} ${isDone ? "opacity-70" : ""}`}
                                                    >
                                                      {task.priority === "high"
                                                        ? "Alta"
                                                        : task.priority ===
                                                            "low"
                                                          ? "Baixa"
                                                          : "Média"}
                                                    </Badge>

                                                    {task.description && (
                                                      <AlignLeft className="h-3.5 w-3.5" />
                                                    )}
                                                    {task.dueDate && (
                                                      <span className="flex items-center gap-1">
                                                        <CalendarDays className="h-3.5 w-3.5" />
                                                        {new Date(
                                                          `${task.dueDate}T00:00`,
                                                        ).toLocaleDateString(
                                                          "pt-BR",
                                                          {
                                                            day: "2-digit",
                                                            month: "short",
                                                          },
                                                        )}
                                                      </span>
                                                    )}
                                                  </div>
                                                  {taskAssignees.length > 0 && (
                                                    <div className="flex items-center -space-x-2 [&>[data-avatar]]:ring-2 [&>[data-avatar]]:ring-[var(--card-bg)]">
                                                      {taskAssignees
                                                        .slice(0, 3)
                                                        .map((person) => (
                                                          <span
                                                            key={person.id}
                                                            title={person.name}
                                                          >
                                                            <Avatar
                                                              border
                                                              size="xs"
                                                              src={
                                                                person.photoURL ||
                                                                null
                                                              }
                                                              alt={person.name}
                                                              initials={initials(
                                                                person.name,
                                                              )}
                                                            />
                                                          </span>
                                                        ))}
                                                      {taskAssignees.length >
                                                        3 && (
                                                        <span
                                                          title={taskAssignees
                                                            .slice(3)
                                                            .map(
                                                              (person) =>
                                                                person.name,
                                                            )
                                                            .join(", ")}
                                                          className="flex size-6 items-center justify-center rounded-full border bg-muted text-[9px] font-semibold ring-2 ring-[var(--card-bg)]"
                                                        >
                                                          +
                                                          {taskAssignees.length -
                                                            3}
                                                        </span>
                                                      )}
                                                    </div>
                                                  )}
                                                </div>
                                              </Card>
                                            </ContextMenuTrigger>

                                            <ContextMenuContent className="w-52">
                                              <ContextMenuItem
                                                onClick={() => openTask(task)}
                                              >
                                                Editar
                                              </ContextMenuItem>
                                              <ContextMenuItem>
                                                Mover
                                              </ContextMenuItem>

                                              <ContextMenuSeparator />

                                              {!isConfirmingTask ? (
                                                <Button
                                                  variant="ghost"
                                                  size="sm"
                                                  className="w-full justify-start text-rose-500 hover:text-rose-500"
                                                  onClick={() =>
                                                    setConfirmTaskId(task.id)
                                                  }
                                                >
                                                  <Trash2 className="h-4 w-4" />
                                                  Deletar
                                                </Button>
                                              ) : (
                                                <>
                                                  <ConfirmDelete
                                                    disabled={isDeletingTask}
                                                    onCancel={() =>
                                                      setConfirmTaskId(null)
                                                    }
                                                    onConfirm={() =>
                                                      handleDeleteTask(task.id)
                                                    }
                                                  />
                                                  {deleteError && (
                                                    <p className="px-2 pb-2 text-xs font-medium text-rose-500">
                                                      {deleteError}
                                                    </p>
                                                  )}
                                                </>
                                              )}
                                            </ContextMenuContent>
                                          </ContextMenu>
                                        </div>
                                      );
                                    }}
                                  </Draggable>
                                );
                              })}
                              {drop.placeholder}
                              <Button
                                onClick={() => addTask(column.id)}
                                variant="ghost"
                              >
                                <Plus className="h-4 w-4" /> Adicionar tarefa
                              </Button>
                            </div>
                          )}
                        </Droppable>
                      </div>
                    )}
                  </Draggable>
                );
              })}
              {provided.placeholder}
              <Button onClick={addColumn} variant="secondary" className="">
                <Plus className="h-4 w-4" /> Adicionar lista
              </Button>
            </div>
          )}
        </Droppable>
      </DragDropContext>

      {selectedTask && (
        <Drawer
          open={Boolean(selectedTask)}
          onOpenChange={(open) => {
            if (!open) {
              setSelectedTaskId(null);
              setDatePickerOpen(false);
            }
          }}
          swipeDirection="right"
        >
          <DrawerContent
            className="
              flex h-dvh w-[min(92vw,36rem)] max-w-xl
              flex-col gap-0 overflow-visible p-0
              border-l border-[var(--border-color)]
              bg-[var(--card-bg)]
              data-[swipe-axis=x]:h-dvh
              data-[swipe-axis=x]:w-[min(92vw,36rem)]
              data-[swipe-axis=x]:max-w-xl
              data-[swipe-axis=x]:rounded-l-2xl
              data-[swipe-axis=x]:rounded-r-none
            "
          >
            {/* Cabeçalho */}
            <DrawerHeader
              className="
              shrink-0 border-b border-[var(--border-color)]
              px-6 py-5 text-left
            "
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <Badge
                    variant="outline"
                    className="
                      mb-3 rounded-lg
                      border-[var(--accent-color)]/20
                      bg-[var(--accent-color)]/5
                      text-[var(--accent-color)]
                    "
                  >
                    <Circle className="mr-1 size-2 fill-current" />
                    Cartão da tarefa
                  </Badge>

                  <DrawerTitle
                    className="
                    text-lg font-bold tracking-tight
                    text-[var(--text-primary)]
                  "
                  >
                    Editar tarefa
                  </DrawerTitle>

                  <DrawerDescription
                    className="
                    mt-1 text-xs text-[var(--text-secondary)]
                  "
                  >
                    Gerencie as informações, o responsável e o prazo.
                  </DrawerDescription>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => setSelectedTaskId(null)}
                  className="
                    size-9 shrink-0 rounded-xl
                    text-[var(--text-secondary)]
                    hover:bg-[var(--accent-color)]/10
                    hover:text-[var(--text-primary)]
                  "
                  aria-label="Fechar"
                >
                  <X size={17} />
                </Button>
              </div>
            </DrawerHeader>

            {/* Container dos portais dos campos */}
            <div
              ref={setDrawerPortalContainer}
              className="
                relative flex min-h-0 flex-1
                flex-col overflow-visible
              "
            >
              {/* Conteúdo rolável */}
              <div
                className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain p-6"
                data-lenis-prevent
              >
                {/* Título */}
                <div className="space-y-2">
                  <Label
                    htmlFor="task-content"
                    className="text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Título da tarefa
                  </Label>

                  <Input
                    id="task-content"
                    value={(draft.content as string) || ""}
                    onChange={(e) =>
                      setDraft((current) => ({
                        ...current,
                        content: e.target.value,
                      }))
                    }
                    placeholder="Nome da tarefa..."
                    className="
                      rounded-xl
                      border-[var(--border-color)]
                      bg-[var(--bg-app)]
                      text-base font-semibold
                      text-[var(--text-primary)]
                      shadow-none
                      focus-visible:border-[var(--accent-color)]
                      focus-visible:ring-[var(--accent-color)]/20
                    "
                  />
                </div>

                {/* Responsável e prazo */}
                <div className="flex flex-row items-center justify-between gap-5">
                  {/* Responsável */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-[var(--text-secondary)]">
                      Responsáveis
                    </Label>
                    <div className="grid grid-cols-2">
                      {selectedAssignees.length > 0 ? (
                        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                          {selectedAssignees.slice(0, 3).map((person) => (
                            <Link
                              key={person.id}
                              to="/profile"
                              className="flex items-center gap-1 rounded-full text-[10px] font-medium transition-transform hover:scale-[1.1]"
                            >
                              <Avatar
                                size="xs"
                                src={person.photoURL || null}
                                alt={person.name}
                                initials={initials(person.name)}
                              />
                            </Link>
                          ))}
                          {selectedAssignees.length > 3 && (
                            <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                              +{selectedAssignees.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[var(--text-secondary)]"></span>
                      )}

                      <Popover
                        open={assigneeOpen}
                        onOpenChange={setAssigneeOpen}
                      >
                        <PopoverTrigger
                          render={
                            <Button
                              type="button"
                              variant="outline"
                              className="
                                rounded-full h-7 w-7 justify-center items-center
                                text-xs text-[var(--text-primary)] cursor-pointer
                                shadow-none
                              "
                            />
                          }
                        >
                          <Plus />
                        </PopoverTrigger>

                        <PopoverContent
                          align="start"
                          className="
                          z-[120] w-[min(20rem,calc(100vw-2rem))]
                          rounded-xl border-[var(--border-color)]
                          bg-[var(--card-bg)] p-2
                          text-[var(--text-primary)] shadow-xl
                        "
                        >
                          <div className="relative">
                            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              value={assigneeSearch}
                              onChange={(event) =>
                                setAssigneeSearch(event.target.value)
                              }
                              placeholder="Buscar pessoa..."
                              className="h-9 pl-8 text-xs"
                            />
                          </div>

                          <div
                            className="max-h-64 overflow-y-auto"
                            data-lenis-prevent
                          >
                            {filteredUsers.length === 0 && (
                              <p className="px-2 py-4 text-center text-xs text-[var(--text-secondary)]">
                                Nenhuma pessoa encontrada.
                              </p>
                            )}
                            {filteredUsers.map((person) => {
                              const isSelected = draftAssigneeIds.includes(
                                person.id,
                              );

                              return (
                                <button
                                  key={person.id}
                                  type="button"
                                  aria-pressed={isSelected}
                                  onClick={() => toggleAssignee(person.id)}
                                  className={`flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left transition-colors ${
                                    isSelected
                                      ? "bg-[var(--accent-color)]/10"
                                      : "hover:bg-[var(--accent-color)]/5"
                                  }`}
                                >
                                  <Avatar
                                    size="xs"
                                    border
                                    src={person.photoURL || null}
                                    alt={person.name}
                                    initials={initials(person.name)}
                                  />
                                  <span className="min-w-0 flex-1 truncate text-xs font-medium">
                                    {person.name}
                                  </span>
                                  <span
                                    className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                                      isSelected
                                        ? "border-[var(--accent-color)] bg-[var(--accent-color)] text-white"
                                        : "border-[var(--border-color)]"
                                    }`}
                                  >
                                    {isSelected && <Check size={11} />}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="border-t border-[var(--border-color)] pt-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-full text-xs text-[var(--text-secondary)] hover:text-rose-500"
                              disabled={draftAssigneeIds.length === 0}
                              onClick={clearAssignees}
                            >
                              Limpar responsáveis
                            </Button>
                          </div>
                        </PopoverContent>
                      </Popover>
                    </div>

                    <p className="text-[10px] text-[var(--text-secondary)]">
                      Selecione uma ou mais pessoas.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="task-content"
                      className="text-xs font-semibold text-[var(--text-secondary)]"
                    >
                      Label
                    </Label>
                    <div className="flex flex-row wrap gap-2">
                      <div className="bg-green-900 h-5 w-10 px-5 text-xs rounded-xs flex justify-center items-center">
                        Green
                      </div>
                      <div className="bg-red-900 h-5 w-10 px-5 text-xs rounded-xs flex justify-center items-center">
                        Red
                      </div>
                      <div className="bg-yellow-900 h-5 w-10 px-5 text-xs rounded-xs flex justify-center items-center">
                        Yellow
                      </div>
                    </div>
                  </div>

                  {/* Prazo */}
                  <div className="space-y-2">
                    <Label className="text-xs font-semibold text-[var(--text-secondary)]">
                      Prazo
                    </Label>

                    <Popover
                      open={datePickerOpen}
                      onOpenChange={setDatePickerOpen}
                    >
                      <PopoverTrigger
                        render={
                          <Button
                            type="button"
                            variant="outline"
                            className="
                              w-full justify-start gap-2
                              rounded-sm px-3 font-normal
                              border-[var(--border-color)]
                              bg-[var(--bg-app)]
                              text-sm text-[var(--text-primary)]
                              shadow-none
                              hover:bg-[var(--accent-color)]/5
                              hover:text-[var(--text-primary)]
                            "
                          />
                        }
                      >
                        <CalendarDays
                          size={15}
                          className="shrink-0 text-[var(--accent-color)]"
                        />

                        {draft.dueDate ? (
                          new Date(
                            `${draft.dueDate}T12:00:00`,
                          ).toLocaleDateString("pt-BR")
                        ) : (
                          <span className="text-[var(--text-secondary)]">
                            Selecionar data
                          </span>
                        )}
                      </PopoverTrigger>

                      <PopoverContent
                        align="start"
                        className="
                          z-[120] w-auto rounded-xl p-0
                          border-[var(--border-color)]
                          bg-[var(--card-bg)]
                          shadow-xl
                        "
                      >
                        <Calendar
                          mode="single"
                          selected={parseDateOnly(draft.dueDate as string)}
                          onSelect={(date) => {
                            setDraft((current) => ({
                              ...current,
                              dueDate: date ? formatDateOnly(date) : "",
                            }));

                            setDatePickerOpen(false);
                          }}
                          className="rounded-xl"
                        />

                        {draft.dueDate && (
                          <div className="border-t border-[var(--border-color)] p-2">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="
                                h-8 w-full text-xs
                                text-[var(--text-secondary)]
                                hover:text-rose-500
                              "
                              onClick={() => {
                                setDraft((current) => ({
                                  ...current,
                                  dueDate: "",
                                }));

                                setDatePickerOpen(false);
                              }}
                            >
                              Limpar prazo
                            </Button>
                          </div>
                        )}
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                {/* Prioridade */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-[var(--text-secondary)]">
                    Prioridade
                  </Label>

                  <Select
                    items={priorityOptions}
                    value={selectedPriority}
                    itemToStringValue={(option: PriorityOption) => option.label}
                    onValueChange={(option: PriorityOption | null) => {
                      if (!option) return;

                      setDraft((current) => ({
                        ...current,
                        priority: option.value as Task["priority"],
                      }));
                    }}
                  >
                    <SelectTrigger
                      className="
                      h-10 w-full rounded-xl
                      border-[var(--border-color)]
                      bg-[var(--bg-app)]
                      text-sm text-[var(--text-primary)]
                      shadow-none
                      focus-visible:border-[var(--accent-color)]
                      focus-visible:ring-[var(--accent-color)]/20
                    "
                    >
                      <SelectValue placeholder="Selecionar prioridade" />
                    </SelectTrigger>

                    <SelectContent
                      className="
                        border-[var(--border-color)]
                        bg-[var(--card-bg)]
                        text-[var(--text-primary)]
                        shadow-xl
                      "
                    >
                      <SelectGroup>
                        {priorityOptions.map((option) => (
                          <SelectItem key={option.value} value={option}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>

                  <p className="text-[10px] text-[var(--text-secondary)]">
                    Defina a urgência e a importância desta tarefa.
                  </p>
                </div>

                {/* Descrição */}
                <div className="space-y-2">
                  <Label
                    htmlFor="task-description"
                    className="text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Descrição
                  </Label>

                  <Textarea
                    id="task-description"
                    value={(draft.description as string) || ""}
                    onChange={(e) =>
                      setDraft((current) => ({
                        ...current,
                        description: e.target.value,
                      }))
                    }
                    className="
                      min-h-36 resize-y rounded-xl
                      border-[var(--border-color)]
                      bg-[var(--bg-app)]
                      text-sm text-[var(--text-primary)]
                      placeholder:text-[var(--text-secondary)]/60
                      shadow-none
                      focus-visible:border-[var(--accent-color)]
                      focus-visible:ring-[var(--accent-color)]/20
                    "
                    placeholder="Adicione detalhes, contexto e próximos passos..."
                  />
                </div>
              </div>
            </div>

            {/* Rodapé fixo */}
            <DrawerFooter
              className="
              shrink-0 border-t border-[var(--border-color)]
              bg-[var(--card-bg)]
              p-5 sm:flex-row sm:items-center sm:justify-between
            "
            >
              <Button
                type="button"
                variant="destructive"
                onClick={async () => {
                  await deleteTask(selectedTaskId!);
                  setSelectedTaskId(null);
                }}
                className="gap-2 rounded-xl"
              >
                <Trash2 size={15} />
                Excluir tarefa
              </Button>

              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedTaskId(null)}
                  className="
                    rounded-xl border-[var(--border-color)]
                    text-[var(--text-secondary)]
                  "
                >
                  Cancelar
                </Button>

                <Button
                  type="button"
                  onClick={saveTask}
                  disabled={!draft.content?.trim()}
                  className="gap-2 rounded-xl"
                >
                  <Check size={15} />
                  Salvar alterações
                </Button>
              </div>
            </DrawerFooter>
          </DrawerContent>
        </Drawer>
      )}
    </>
  );
}