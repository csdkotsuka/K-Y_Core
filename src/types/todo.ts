export type TodoAssignee = 'shared' | 'kazuhiro' | 'yu';
export type TodoPriority = 'high' | 'normal' | 'low';
export type TodoFilterStatus = 'active' | 'completed' | 'all';

export interface TodoItem {
  id: string;
  title: string;
  completed: boolean;
  assignee: TodoAssignee;
  priority: TodoPriority;
  dueDate?: string; // YYYY-MM-DD
  memo?: string;
  createdBy: string;
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
}
