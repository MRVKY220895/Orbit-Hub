import { useState } from 'react';
import { orbitConfirm } from '../../../../shell/ConfirmDialog';
import type { GroceryPantryItem, PantryStockStatus } from '../../types';
import { normalizeGroceryKey, upsertItemsByName } from './groceryMaster';

export function cloneMasterItemForActive(
  item: GroceryPantryItem,
  idx: number,
  options?: { resetStatus?: boolean }
): GroceryPantryItem {
  const nowIso = new Date().toISOString();
  return {
    ...item,
    id: `groc_m_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 5)}`,
    stockStatus: options?.resetStatus ? ('need_to_check' as PantryStockStatus) : item.stockStatus,
    checked: false,
    updatedAt: nowIso,
  };
}

export function mergeMissingFromMaster(
  activeItems: GroceryPantryItem[],
  masterItems: GroceryPantryItem[],
  options?: { resetStatus?: boolean }
): { next: GroceryPantryItem[]; addedCount: number } {
  const existingKeys = new Set(activeItems.map((i) => normalizeGroceryKey(i.name)));
  const additions: GroceryPantryItem[] = [];
  masterItems.forEach((m, idx) => {
    const key = normalizeGroceryKey(m.name);
    if (!key || existingKeys.has(key)) return;
    existingKeys.add(key);
    additions.push(cloneMasterItemForActive(m, idx, options));
  });
  return {
    next: additions.length > 0 ? [...activeItems, ...additions] : activeItems,
    addedCount: additions.length,
  };
}

interface UseMasterListActionsArgs {
  groceryItems: GroceryPantryItem[];
  groceryMasterItems: GroceryPantryItem[];
  onSaveGrocery: (items: GroceryPantryItem[]) => void;
  onSaveGroceryMaster?: (items: GroceryPantryItem[]) => void;
  setGFilter: (f: 'to_buy' | 'out_of_stock' | 'need_to_check' | 'running_low' | 'in_pantry' | 'not_required' | 'checked' | 'all') => void;
  onNotify: (msg: string) => void;
}

export function useMasterListActions({
  groceryItems,
  groceryMasterItems,
  onSaveGrocery,
  onSaveGroceryMaster,
  setGFilter,
  onNotify,
}: UseMasterListActionsArgs) {
  const [masterModalOpen, setMasterModalOpen] = useState(false);

  const handleSaveCurrentAsMaster = async () => {
    if (groceryItems.length === 0) {
      onNotify('Add items first before saving as Master List.');
      return;
    }
    const ok = await orbitConfirm({
      title: 'Set Current List as Master List',
      message: `Save all ${groceryItems.length} current items (names, quantities, categories) as your reusable Master List blueprint?`,
      confirmLabel: 'Save as Master',
      tone: 'primary',
    });
    if (!ok) return;
    onSaveGroceryMaster?.(
      groceryItems.map((i, idx) => ({
        ...i,
        id: `mst_${Date.now().toString(36)}_${idx}`,
        checked: false,
      }))
    );
    onNotify(`Saved ${groceryItems.length} items to Master List!`);
  };

  const handleLoadMasterToPantry = async (resetStatuses: boolean) => {
    if (groceryMasterItems.length === 0) {
      onNotify('No Master List saved yet — import a sheet or click Save as Master.');
      return;
    }
    const ok = await orbitConfirm({
      title: resetStatuses ? 'Start Fresh Monthly Check' : 'Restore Full Master List',
      message: resetStatuses
        ? `Load all ${groceryMasterItems.length} items from Master List as "Need to check" into your Active list? Your Master List stays safely saved.`
        : `Replace your Active list with all ${groceryMasterItems.length} Master List items? Your Master List stays safely saved.`,
      confirmLabel: resetStatuses ? 'Start Monthly Check' : 'Load Master List',
      tone: 'primary',
    });
    if (!ok) return;
    const loaded = groceryMasterItems.map((i, idx) =>
      cloneMasterItemForActive(i, idx, { resetStatus: resetStatuses })
    );
    onSaveGrocery(loaded);
    setGFilter(resetStatuses ? 'need_to_check' : 'all');
    onNotify(
      resetStatuses
        ? `Loaded ${loaded.length} items as "Need to check" — Master List untouched!`
        : `Loaded ${loaded.length} items from Master List!`
    );
  };

  const handleAddMissingFromMaster = () => {
    if (groceryMasterItems.length === 0) {
      onNotify('No Master List saved yet — import one first.');
      return;
    }
    const { next, addedCount } = mergeMissingFromMaster(groceryItems, groceryMasterItems, {
      resetStatus: true,
    });
    if (addedCount === 0) {
      onNotify('All Master List items are already in your Active list!');
      return;
    }
    onSaveGrocery(next);
    setGFilter('all');
    onNotify(`Added ${addedCount} item(s) from Master List into your Active list!`);
  };

  const handleAddOneFromMaster = (item: GroceryPantryItem) => {
    const key = normalizeGroceryKey(item.name);
    if (groceryItems.some((g) => normalizeGroceryKey(g.name) === key)) {
      onNotify(`"${item.name}" is already in your Active list.`);
      return;
    }
    const cloned = cloneMasterItemForActive(item, 0, { resetStatus: true });
    onSaveGrocery([cloned, ...groceryItems]);
    onNotify(`Added "${item.name}" to Active list!`);
  };

  const handleAddItemsToMaster = (selected: GroceryPantryItem[]) => {
    if (selected.length === 0) return;
    const nextMaster = upsertItemsByName(groceryMasterItems, selected, { overwriteFields: true });
    onSaveGroceryMaster?.(nextMaster);
    onNotify(`Updated Master List with ${selected.length} item(s) (${nextMaster.length} total)!`);
  };

  const handleSaveMasterList = (nextMaster: GroceryPantryItem[]) => {
    onSaveGroceryMaster?.(
      nextMaster
        .map((m) => ({ ...m, name: m.name.trim(), checked: false }))
        .filter((m) => m.name.length > 0)
    );
    onNotify(`Saved Master List (${nextMaster.filter((m) => m.name.trim()).length} items)!`);
  };

  const handleClearActiveList = async () => {
    if (groceryItems.length === 0) return;
    const ok = await orbitConfirm({
      title: 'Clear Entire Active List',
      message: `Remove all ${groceryItems.length} item(s) from your Active Pantry list?${
        groceryMasterItems.length > 0
          ? ` Your saved Master List (${groceryMasterItems.length} items) will NOT be deleted — you can add items back in 1 click anytime.`
          : ''
      }`,
      confirmLabel: 'Clear Active List',
      tone: 'danger',
    });
    if (!ok) return;
    onSaveGrocery([]);
    setGFilter('all');
    onNotify(
      groceryMasterItems.length > 0
        ? `Cleared Active list — Master List (${groceryMasterItems.length} items) is safe!`
        : 'Cleared Active list.'
    );
  };

  const handleDeleteMasterList = async () => {
    if (groceryMasterItems.length === 0) return;
    const ok = await orbitConfirm({
      title: 'Delete Saved Master List',
      message: `Permanently delete your saved Master List (${groceryMasterItems.length} items)? Your current Active Pantry list (${groceryItems.length} items) will NOT be deleted.`,
      confirmLabel: 'Delete Master List',
      tone: 'danger',
    });
    if (!ok) return;
    onSaveGroceryMaster?.([]);
    setMasterModalOpen(false);
    onNotify('Deleted Master List (Active Pantry list untouched).');
  };

  return {
    masterModalOpen,
    setMasterModalOpen,
    handleSaveCurrentAsMaster,
    handleLoadMasterToPantry,
    handleAddMissingFromMaster,
    handleAddOneFromMaster,
    handleAddItemsToMaster,
    handleSaveMasterList,
    handleClearActiveList,
    handleDeleteMasterList,
  };
}
