export type ReactionTargetType = 'post' | 'energy';
export type FavoriteTargetType = 'post' | 'energy' | 'link';

export interface NewsPost {
  id: string;
  title: string;
  summary: string;
  content: string;
  tags: string[];
  pollOptions: string[] | null;
  createdAt: string;
  isPublished: boolean;
}

export interface ProjectItem {
  id: string;
  title: string;
  summary: string;
  details: string;
  tags: string[];
  status: 'completed' | 'in-progress' | 'archived';
  year: number;
  icon: string;
  internalPath?: string;
  demoUrl?: string | null;
  repoUrl?: string | null;
  pinned?: boolean;
}

export interface CreativeItem {
  id: string;
  category: 'video' | 'music' | 'playlist' | 'stream';
  title: string;
  description: string;
  provider: string;
  url: string;
  icon: string;
  embedUrl?: string | null;
}

export interface EnergyDrinkItem {
  id: string;
  brand: string;
  name: string;
  imageUrl: string;
  rating: number;
  note: string | null;
  externalUrl: string | null;
}

export interface UsefulLinkItem {
  id: string;
  title: string;
  url: string;
  category: string;
  description: string;
  details?: string;
}

export interface PlatformItem {
  id: string;
  name: string;
  username: string;
  url: string;
  description: string;
  icon: string;
}

export interface SetupGroup {
  id: string;
  category: string;
  icon: string;
  summary: string;
  items: Array<{ label: string; value: string }>;
}

export type ReactionTone = 'positive' | 'neutral' | 'negative';

export interface ReactionOption {
  emoji: string;
  label: string;
  tone: ReactionTone;
}

export interface ReactionSummary {
  emoji: string;
  label: string;
  tone: ReactionTone;
  count: number;
  reacted: boolean;
}

export interface RawReactionRow {
  target_type: ReactionTargetType;
  target_id: string;
  user_id: string;
  emoji: string;
}

export interface RawVoteRow {
  post_id: string;
  user_id: string;
  option_index: number;
}
