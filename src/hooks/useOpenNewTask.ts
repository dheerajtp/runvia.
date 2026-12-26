import { router } from 'expo-router';

// Its own file, so Home does not load what "New task" needs.
export function useOpenNewTask() {
  return () => router.push('/new-task');
}
