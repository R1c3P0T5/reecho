import type { RequestError } from "@/api"

export type Loaded<Value> =
  | { state: "loading" }
  | { state: "failed"; failure: RequestError }
  | { state: "loaded"; value: Value }

export async function settle<Value>(
  request: Promise<Value>
): Promise<Loaded<Value>> {
  try {
    return { state: "loaded", value: await request }
  } catch (error) {
    return { state: "failed", failure: error as RequestError }
  }
}
