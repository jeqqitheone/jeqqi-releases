export interface StudioKareUser {
  id: string;
  email: string;
  createdAt: string;
}

export interface StudioKareSession {
  id: string;
  userId: string;
  expiresAt: Date;
}
