export type WishlistAuthor = 'kazuhiro' | 'yu' | 'shared';
export type WishlistCategory = 'item' | 'place' | 'food' | 'experience' | 'other';
export type WishlistFilterStatus = 'want' | 'achieved' | 'all';
export type WishlistTicketType = 'reward' | 'request';

export interface WishlistItem {
  id: string;
  title: string;
  achieved: boolean;
  addedBy: WishlistAuthor;
  category: WishlistCategory;
  ticketType?: WishlistTicketType;
  priceEstimate?: number;
  url?: string;
  memo?: string;
  createdAt: number;
  updatedAt: number;
  achievedAt?: number;
}
