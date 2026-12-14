export type SharedAuthor = 'kazuhiro' | 'yu' | 'shared';
export type SharedItemFilterType = 'all' | 'file' | 'text_link';

export interface SharedGroup {
  id: string;
  name: string;
  createdAt: number;
}

export interface SharedAttachment {
  url: string;
  storagePath: string;
  name: string;
  mimeType: string;
  size: number;
  isImage: boolean;
}

export interface SharedSpaceItem {
  id: string;
  title: string;
  text?: string;
  url?: string;
  attachment?: SharedAttachment;
  groupId?: string;
  addedBy: SharedAuthor;
  createdAt: number;
  updatedAt: number;
}
