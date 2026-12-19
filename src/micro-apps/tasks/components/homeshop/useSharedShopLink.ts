import { useEffect, useRef, useState } from 'react';
import {
  buildShortShopUrl,
  deleteSharedShopList,
  mergeSharedItemsIntoPantry,
  publishSharedShopList,
  subscribeSharedShopList,
} from '../../../../core/sharedShopSync';
import type { GroceryPantryItem } from '../../types';
import { todayIsoDate } from './groceryMaster';

interface UseSharedShopLinkArgs {
  groceryItems: GroceryPantryItem[];
  filteredGrocery: GroceryPantryItem[];
  gFilter: string;
  activeShareShopId?: string;
  onSaveActiveShareShopId?: (shortId: string | undefined) => void;
  onSaveGrocery: (items: GroceryPantryItem[]) => void;
  onNotify: (msg: string) => void;
}

export function useSharedShopLink({
  groceryItems,
  filteredGrocery,
  gFilter,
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
  itemsRef.current = groceryItems;
  onSaveRef.current = onSaveGrocery;

  useEffect(() => {
    if (!activeShareShopId) return;
    const unsub = subscribeSharedShopList(activeShareShopId, (docData) => {
      if (!Array.isArray(docData.items)) return;
      const { next, changed } = mergeSharedItemsIntoPantry(itemsRef.current, docData.items);
      if (changed) {
        onSaveRef.current(next);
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
    const actionable =
      gFilter === 'all'
        ? groceryItems.filter(
            (i) => i.stockStatus === 'out_of_stock' || i.stockStatus === 'running_low'
          )
        : filteredGrocery;
    const list =
      actionable.length > 0
        ? actionable
        : filteredGrocery.length > 0
        ? filteredGrocery
        : groceryItems;
    if (list.length === 0) {
      onNotify('Add items before creating a shopping checklist link.');
      return;
    }
    setShareBusy(true);
    try {
      const res = await publishSharedShopList(
        list,
        `Shopping (${todayIsoDate()})`,
        activeShareShopId
      );
      setShareLinkUrl(res.url);
      setShareLinkMode(res.mode);
      if (res.shortId && res.shortId !== activeShareShopId) {
        onSaveActiveShareShopId?.(res.shortId);
      }
      try {
        await navigator.clipboard.writeText(res.url);
        onNotify(
          res.mode === 'cloud'
            ? `Live short link copied for ${list.length} item(s) — phone edits sync back here!`
            : `Compact offline link copied for ${list.length} item(s) (sign in for live sync).`
        );
      } catch {
        onNotify(`Checklist link ready for ${list.length} item(s) — copy or open below.`);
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
