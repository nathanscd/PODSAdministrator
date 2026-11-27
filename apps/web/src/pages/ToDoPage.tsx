import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Globe2,
  LayoutGrid,
  List,
  Lock,
  MoreHorizontal,
} from "lucide-react";
import PageTransition from "../components/PageTransition";
import { useTodo } from "../hooks/useTodo";
import { TrelloBoard } from "../components/Todo/TrelloBoard";
import { TodoList } from "../components/Todo/TodoList";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";

export default function TodoPage() {
  const { pageId } = useParams<{ pageId: string }>();
  const navigate = useNavigate();
  const {
    page,
    boardTitle,
    setBoardTitle,
    boardData,
    usersList,
    toggleTaskCompletion,
    onDragEnd,
    addTask,
    addColumn,
    updateColumnTitle,
    deleteColumn,
    updateTaskDetails,
    deleteTask,
    t,
    updatePage,
    getDoneColumnId,
  } = useTodo(pageId);
  const [viewMode, setViewMode] = useState<"board" | "list">("board");

  if (!boardData || !page || !pageId) return null;

  return (
    <PageTransition data-lenis-prevent>
      <main
        className="relative min-h-[calc(100vh-72px)] overflow-hidden bg-[var(card-bg)] px-4 pb-4 pt-5 md:px-7"
        data-lenis-prevent
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-56" />
        <header className="relative z-10 mb-5 flex flex-col gap-4 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => navigate("/todo")}
              className="shrink-0 rounded-xl"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0">
              <div className="mb-1 flex items-center gap-2">
              </div>
              <input
                value={boardTitle}
                onChange={(event) => {
                  setBoardTitle(event.target.value);
                  updatePage(pageId, { title: event.target.value });
                }}
                placeholder={t.todoPage.defaults.untitled}
                className="bg-transparent text-xl tracking-tight outline-none md:text-2xl"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant={page.isPublic ? "greenlight" : "secondary"}
              onClick={() => updatePage(pageId, { isPublic: !page.isPublic })}
              className=""
            >
              {page.isPublic ? (
                <Globe2 className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              {page.isPublic ? t.todoPage.ui.public : t.todoPage.ui.private}
            </Button>
            <div className="flex rounded-xl border border-border bg-card p-1">
              <Button
                variant={viewMode === "board" ? "secondary" : "ghost"}
                size="icon-sm"
                onClick={() => setViewMode("board")}
                title="Visão de quadro"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === "list" ? "secondary" : "ghost"}
                size="icon-sm"
                onClick={() => setViewMode("list")}
                title="Visão de lista"
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
            <Button variant="outline" size="icon" className="rounded-xl">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </div>
        </header>

        {viewMode === "board" ? (
          <TrelloBoard
            boardData={boardData}
            usersList={usersList}
            onDragEnd={onDragEnd}
            addTask={addTask}
            addColumn={addColumn}
            updateColumnTitle={updateColumnTitle}
            deleteColumn={deleteColumn}
            updateTaskDetails={updateTaskDetails}
            deleteTask={deleteTask}
            toggleTaskCompletion={(taskId, columnId) =>
              toggleTaskCompletion(taskId, columnId)
            }
            doneColumnId={getDoneColumnId()}
          />
        ) : (
          <TodoList
            boardData={boardData}
            doneColumnId={getDoneColumnId()}
            addTask={addTask}
            toggleTaskCompletion={(event, taskId, columnId) =>
              toggleTaskCompletion(taskId, columnId)
            }
            onTaskClick={(taskId) => {}}
            deleteTask={deleteTask}
            usersList={usersList}
            t={t}
          />
        )}
      </main>
    </PageTransition>
  );
}
