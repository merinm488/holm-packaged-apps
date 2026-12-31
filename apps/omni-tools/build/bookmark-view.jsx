import { useSyncExternalStore } from 'react';
import { snapshot, subscribe } from './session.mjs';

// The upstream views read bookmarks on mount and keep their own click state.
// Remount only those views for remote/session changes, not the active tool.
export function bookmarkView(View) {
  const revision = () => snapshot().revision;
  return function BookmarkView(props) {
    const key = useSyncExternalStore(subscribe, revision);
    return <View key={key} {...props} />;
  };
}
