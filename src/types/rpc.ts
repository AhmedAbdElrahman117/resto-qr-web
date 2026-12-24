export interface PaginatedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface RpcErrorDetail {
  code: string;
  user_message?: string;
  developer_message?: string;
  sqlstate?: string;
  detail?: string | null;
  hint?: string | null;
  context?: string | null;
}

export interface RpcEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: RpcErrorDetail;
}
