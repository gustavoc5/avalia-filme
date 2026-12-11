export type RatingGenre = {
  id?: number;
  name: string;
};

export type RatingRow = {
  id: number;
  user_sub: string;
  user_name: string;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_year: string | null;
  rating: string | number;
  summary: string | null;
  genres?: RatingGenre[] | null;
  watched_at?: string | Date | null;
  watched_precision?: "day" | "month" | "year" | null;
  rewatch_worth?: "sim" | "talvez" | "nao" | null;
  emotion_tags?: string[] | null;
  /** Profile ids of people who watched together (excludes the rating author). */
  watched_with?: string[] | null;
  created_at: string | Date;
  updated_at: string | Date;
};

export type CommentRow = {
  id: number;
  user_sub: string;
  user_name: string;
  tmdb_id: number;
  body: string;
  created_at: string | Date;
};

export type FilmGroupRow = {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_year: string | null;
  rating_count: string | number;
  avg_rating: string | number;
  last_rated_at: string | Date;
  /** Profile ids (user_sub) who rated this film */
  raters?: string[] | null;
};

export type FilmListItem = {
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  release_year: string | null;
  rating_count: number;
  avg_rating: number;
  last_rated_at: string;
  raters: string[];
  wishlist_by: string[];
};

export type WishlistRow = {
  id: number;
  profile_id: string;
  tmdb_id: number;
  title: string;
  poster_path: string | null;
  created_at: string | Date;
};

export type RatingLikeRow = {
  id: number;
  rating_id: number;
  profile_id: string;
  reaction: string;
  created_at: string | Date;
};

export type RatingLikeSummary = {
  rating_id: number;
  count: number;
  reactions: string[];
  liked_by: string[];
};
