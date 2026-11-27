import React from 'react';
import { Draggable } from '@hello-pangea/dnd';
import { CheckCircle2, Circle, AlignLeft } from 'lucide-react';
import { Task } from '../../types';
import { getTaskAssignees, type TaskAssignee } from '../../hooks/useTodo';

interface TodoCardProps {
  task: Task;
  index: number;
  isDoneColumn: boolean;
  toggleTaskCompletion: (e: React.MouseEvent, taskId: string) => void;
  onClick: () => void;
  usersList?: TaskAssignee[];
}

export const TodoCard: React.FC<TodoCardProps> = ({
  task,
  index,
  isDoneColumn,
  toggleTaskCompletion,
  onClick,
  usersList = [],
}) => {
  const assignees = getTaskAssignees(task, usersList);
  return (
    <Draggable draggableId={task.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={onClick}
          style={{
            ...provided.draggableProps.style,
            ...(snapshot.isDragging
              ? {
                  transform: provided.draggableProps.style?.transform
                    ? `${provided.draggableProps.style.transform} scale(1.05) rotate(3deg)`
                    : 'scale(1.05) rotate(3deg)',
                  boxShadow: '0 25px 50px -12px rgba(255, 106, 0, 0.4)',
                  borderColor: 'var(--accent-color)',
                  backgroundColor: 'var(--card-bg)',
                  opacity: 1,
                  zIndex: 9999,
                }
              : {}),
          }}
          className={`
            bg-[var(--card-bg)] p-4 rounded-2xl border transition-colors cursor-pointer shadow-sm group relative overflow-hidden
            ${snapshot.isDragging ? '' : 'border-[var(--border-color)] hover:border-[var(--accent-color)]/50'}
            ${isDoneColumn && !snapshot.isDragging ? 'opacity-60 hover:opacity-100' : ''}
          `}
        >
          <div
            className={`absolute left-0 top-0 bottom-0 w-1 transition-colors ${
              isDoneColumn
                ? 'bg-emerald-500'
                : 'bg-[var(--accent-color)] opacity-0 group-hover:opacity-100'
            }`}
          />

          <div className="flex items-start gap-3">
            <button
              onClick={(e) => toggleTaskCompletion(e, task.id)}
              className="mt-0.5 shrink-0 text-[var(--text-secondary)] hover:text-emerald-500 transition-colors"
            >
              {isDoneColumn ? (
                <CheckCircle2 size={18} className="text-emerald-500" />
              ) : (
                <Circle size={18} />
              )}
            </button>

            <div className="flex-1">
              <p
                className={`text-sm mb-3 transition-colors ${
                  isDoneColumn
                    ? 'text-[var(--text-secondary)] line-through decoration-[var(--border-color)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {task.content}
              </p>
              <p
                className={`text-xs mb-3 opacity-60 transition-colors ${
                  isDoneColumn
                    ? 'text-[var(--text-secondary)] line-through decoration-[var(--border-color)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {task.description}
              </p>

              <div className="flex items-center justify-between mt-2">
                <div className="flex items-center -space-x-1.5">
                  {assignees.slice(0, 3).map((person) =>
                    person.photoURL ? (
                      <img
                        key={person.id}
                        src={person.photoURL}
                        alt={person.name}
                        title={person.name}
                        className="w-5 h-5 rounded-full border-2 border-[var(--card-bg)] object-cover"
                      />
                    ) : (
                      <div
                        key={person.id}
                        title={person.name}
                        className="w-5 h-5 rounded-full border-2 border-[var(--card-bg)] bg-gradient-to-tr from-blue-500 to-cyan-500 flex items-center justify-center text-[7px] text-white font-black"
                      >
                        {(person.name || '?').charAt(0).toUpperCase()}
                      </div>
                    ),
                  )}
                  {assignees.length > 3 && (
                    <div
                      title={assignees.slice(3).map((person) => person.name).join(', ')}
                      className="w-5 h-5 rounded-full border-2 border-[var(--card-bg)] bg-[var(--bg-app)] flex items-center justify-center text-[7px] font-black text-[var(--text-secondary)]"
                    >
                      +{assignees.length - 3}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Draggable>
  );
};
