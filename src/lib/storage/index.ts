import { LocalRepository } from "./local";
import { SupabaseRepository } from "./supabase";
import type { Repository } from "../types";

let _repo: Repository | null = null;

export function getRepository(): Repository {
  if (_repo) return _repo;
  _repo = SupabaseRepository.available()
    ? new SupabaseRepository()
    : new LocalRepository();
  return _repo;
}

export type { Repository } from "../types";
