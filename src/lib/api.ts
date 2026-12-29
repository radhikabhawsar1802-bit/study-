import type {
  DashboardPayload,
  EducationCategory,
  GroupDetail,
  GroupIconMotif,
  GroupSummary,
  GroupVisibility,
  LiveMemberSession,
  SessionsStatsPayload,
  StudentPrivateProfile,
  StudentPublicProfile,
  StudySessionRecord,
  SubjectItem,
} from '../types';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'StudySphere',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (memoryToken) {
    headers['Authorization'] = `Bearer ${memoryToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: any = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export const api = {
  async me() {
    return request<{ user: StudentPrivateProfile }>('/api/auth/me');
  },

  async register(payload: {
    name: string;
    username: string;
    email: string;
    password: string;
    category: EducationCategory;
    avatarUrl?: string;
    bio?: string;
  }) {
    const res = await request<{ token: string; user: StudentPrivateProfile }>(
      '/api/auth/register',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    setAuthToken(res.token);
    return res;
  },

  async login(payload: { identifier: string; password: string }) {
    const res = await request<{ token: string; user: StudentPrivateProfile }>(
      '/api/auth/login',
      { method: 'POST', body: JSON.stringify(payload) }
    );
    setAuthToken(res.token);
    return res;
  },

  async logout() {
    try {
      await request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
    } finally {
      setAuthToken(null);
    }
  },

  async updateProfile(payload: {
    name?: string;
    username?: string;
    category?: EducationCategory;
    bio?: string;
    avatarUrl?: string;
    showLiveStatus?: boolean;
    dailyGoalMinutes?: number;
    examTitle?: string;
    examDate?: string;
    defaultGroupId?: string | null;
  }) {
    return request<{ user: StudentPrivateProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async uploadAvatar(imageDataUrl: string) {
    return request<{ user: StudentPrivateProfile; avatarUrl: string }>(
      '/api/profile/avatar',
      { method: 'POST', body: JSON.stringify({ imageDataUrl }) }
    );
  },

  async createSubject(payload: { name: string; color: string }) {
    return request<{ subject: SubjectItem }>('/api/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateSubject(subjectId: string, payload: { name?: string; color?: string }) {
    return request<{ subject: SubjectItem }>(
      `/api/subjects/${encodeURIComponent(subjectId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    );
  },

  async deleteSubject(subjectId: string) {
    return request<{ ok: boolean }>(
      `/api/subjects/${encodeURIComponent(subjectId)}`,
      { method: 'DELETE' }
    );
  },

  async dashboard() {
    return request<DashboardPayload>('/api/dashboard');
  },

  async listGroups() {
    return request<{ myGroups: GroupSummary[]; discoverGroups: GroupSummary[] }>(
      '/api/groups'
    );
  },

  async createGroup(payload: {
    name: string;
    description: string;
    category: EducationCategory;
    visibility: GroupVisibility;
    iconMotif: GroupIconMotif;
  }) {
    return request<{ group: GroupDetail }>('/api/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getGroup(groupId: string) {
    return request<{ group: GroupDetail }>(`/api/groups/${encodeURIComponent(groupId)}`);
  },

  async updateGroup(
    groupId: string,
    payload: {
      name?: string;
      description?: string;
      category?: EducationCategory;
      visibility?: GroupVisibility;
      iconMotif?: GroupIconMotif;
      regenerateInviteCode?: boolean;
    }
  ) {
    return request<{ group: GroupDetail }>(
      `/api/groups/${encodeURIComponent(groupId)}`,
      { method: 'PATCH', body: JSON.stringify(payload) }
    );
  },

  async joinGroup(groupId: string, inviteCode?: string) {
    return request<{ group: GroupDetail }>(
      `/api/groups/${encodeURIComponent(groupId)}/join`,
      { method: 'POST', body: JSON.stringify({ inviteCode }) }
    );
  },

  async joinByCode(inviteCode: string) {
    return request<{ group: GroupDetail }>('/api/groups/join-by-code', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },

  async addMember(groupId: string, username: string) {
    return request<{ group: GroupDetail }>(
      `/api/groups/${encodeURIComponent(groupId)}/members`,
      { method: 'POST', body: JSON.stringify({ username }) }
    );
  },

  async removeMember(groupId: string, memberId: string) {
    return request<{ ok: boolean; left?: boolean }>(
      `/api/groups/${encodeURIComponent(groupId)}/members/${encodeURIComponent(memberId)}`,
      { method: 'DELETE' }
    );
  },

  async searchStudents(query: string) {
    return request<{ students: StudentPublicProfile[] }>(
      `/api/students/search?q=${encodeURIComponent(query)}`
    );
  },

  async startSession(payload: {
    groupId: string | null;
    subject: string;
    subjectId?: string | null;
    subjectColor?: string;
  }) {
    return request<{ activeSession: LiveMemberSession }>('/api/sessions/start', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async stopSession() {
    return request<{ session: StudySessionRecord; groupTotalSeconds: number | null }>(
      '/api/sessions/stop',
      { method: 'POST' }
    );
  },

  async getSessions() {
    return request<SessionsStatsPayload>('/api/sessions');
  },
};
