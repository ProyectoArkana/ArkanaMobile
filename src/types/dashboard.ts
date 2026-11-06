import { Rarity } from './cards';
import { UserRole } from './users';

// Respuesta de GET /api/dashboard (ARK-006): todo el resumen del jugador en una sola petición
export interface DashboardUser {
  id: string;
  username: string;
  role: UserRole;
  wins: number;
  losses: number;
}

export interface DashboardCollection {
  total: number;
  unlocked: number;
}

export interface DashboardDeckCard {
  id: number;
  name: string;
  element: string;
  rarity?: Rarity;
  hp: number;
  attack: number;
  defense: number;
  image_url: string | null;
  position: number;
}

export interface DashboardDeck {
  size: number;
  updated_at: string;
  cards: DashboardDeckCard[];
}

export interface DashboardMatch {
  id: string;
  played_at: string;
  result: 'WIN' | 'LOSS';
  opponent: { id: string; username: string };
}

export interface DashboardResponse {
  user: DashboardUser;
  collection: DashboardCollection;
  deck: DashboardDeck | null; // null = sin mazo activo
  recent_matches: DashboardMatch[];
}
