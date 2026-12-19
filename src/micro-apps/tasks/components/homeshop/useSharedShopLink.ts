import { useEffect, useRef, useState } from 'react';
import {
  buildShortShopUrl,
  deleteSharedShopList,
  mergeSharedItemsIntoPantry,
  publishSharedShopList,
  selectNeedToBuyForLink,
  subscribeSharedShopList,
} from '../../../../core/sharedShopSync';
import type { GroceryPantryItem } from '../../types';
import { todayIsoDate } from './groceryMaster';

interface UseSharedShopLinkArgs {
  groceryItems: GroceryPantryItem[];
  activeShareShopId?: string;
  onSaveActiveShareShopId?: (shortId: string | undefined) => void;
  onSaveGrocery: (items: GroceryPantryItem[]) => void;
  onNotify: (msg: string) => void;
}

export function useSharedShopLink({
  groceryItems,
  activeShareShopId,
  onSaveActiveShareShopId,
  onSaveGrocery,
  onNotify,
}: UseSharedShopLinkArgs) {
  const [shareLinkUrl, setShareLinkUrl] = useState<string | null>(null);
  const [shareLinkMode, setShareLinkMode] = useState<'cloud' | 'offline' | null>(null);
  const [shareBusy, setShareBusy] = useState(false);

  const itemsRef = useRef(groceryItems);
  const onSaveRef = useRef(onSaveGrocery);
  const onNotifyRef = useRef(onNotify);
  const migratedRef = useRef<string | null>(null);
  itemsRef.current = groceryItems;
  onSaveRef.current = onSaveGrocery;
  onNotifyRef.current = onNotify;

  useEffect(() => {
    if (!activeShareShopId) return;
    const unsub = subscribeSharedShopList(activeShareShopId, (docData) => {
      if (!Array.isArray(docData.items)) return;
      const { next, changed } = mergeSharedItemsIntoPantry(itemsRef.current, docData.items);
      if (changed) {
        onSaveRef.current(next);
      }
      // Auto-upgrade any legacy pre-v3.34.2 doc (titled "Shopping (...)" with all items)
      // to strictly "Need to Buy" items once, keeping any already-checked items from the merge above.
      if (
        migratedRef.current !== activeShareShopId &&
        typeof docData.title === 'string' &&
        !docData.title.startsWith('Need to Buy')
      ) {
        migratedRef.current = activeShareShopId;
        const needToBuy = selectNeedToBuyForLink(changed ? next : itemsRef.current);
        if (needToBuy.length > 0) {
          void publishSharedShopList(
            needToBuy,
            `Need to Buy (${todayIsoDate()})`,
            activeShareShopId
          ).then((res) => {
            if (res.mode === 'cloud') {
              onNotifyRef.current(
                `Auto-updated live link to ${needToBuy.length} "Need to Buy" item(s).`
              );
            } else if (res.error) {
              onNotifyRef.current(`Could not auto-update live link: ${res.error}`);
            }
          });
        }
      }
    });
    return () => {
      unsub?.();
    };
  }, [activeShareShopId]);

  const effectiveShareUrl =
    shareLinkUrl || (activeShareShopId ? buildShortShopUrl(activeShareShopId) : null);
  const effectiveShareMode: 'cloud' | 'offline' | null =
    shareLinkMode || (activeShareShopId ? 'cloud' : null);

  const handleShareChecklistLink = async () => {
    const list = selectNeedToBuyForLink(groceryItems);
    if (list.length === 0) {
      onNotify('No items are marked "Need to Buy". Change an item status to Need to Buy first.');
      return;
    }
    setShareBusy(true);
    try {
      const res = await publishSharedShopList(
        list,
        `Need to Buy (${todayIsoDate()})`,
        activeShareShopId
      );
      if (res.mode === 'error') {
        onNotify(`Could not refresh live link: ${res.error || 'Unknown error'}`);
        return;
      }
      setShareLinkUrl(res.url);
      setShareLinkMode(res.mode);
      if (res.shortId && res.shortId !== activeShareShopId) {
        onSaveActiveShareShopId?.(res.shortId);
      }
      try {
        await navigator.clipboard.writeText(res.url);
        onNotify(
          res.mode === 'cloud'
            ? `Live link copied with ${list.length} "Need to Buy" item(s) — phone edits sync back here!`
            : `Compact offline link copied with ${list.length} "Need to Buy" item(s).`
        );
      } catch {
        onNotify(`Link ready with ${list.length} "Need to Buy" item(s) — copy or open below.`);
      }
    } finally {
      setShareBusy(false);
    }
  };

  const handleStopSharingShopLink = async () => {
    if (activeShareShopId) {
      await deleteSharedShopList(activeShareShopId);
      onSaveActiveShareShopId?.(undefined);
    }
    setShareLinkUrl(null);
    setShareLinkMode(null);
    onNotify('Stopped sharing live shopping link.');
  };

  const dismissShareBanner = () => {
    setShareLinkUrl(null);
    setShareLinkMode(null);
  };

  return {
    effectiveShareUrl,
    effectiveShareMode,
    shareBusy,
    handleShareChecklistLink,
    handleStopSharingShopLink,
    dismissShareBanner,
  };
}
