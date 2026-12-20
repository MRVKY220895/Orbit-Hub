import React from 'react';
import { ShoppingCart, Heart, ChefHat, ListChecks } from 'lucide-react';
import { useHomeShop, type HomeShopPanelProps } from './homeshop/useHomeShop';
import { HomeShopGroceryTab } from './homeshop/HomeShopGroceryTab';
import { HomeShopWishlistTab } from './homeshop/HomeShopWishlistTab';
import { HomeShopRecipesTab } from './homeshop/HomeShopRecipesTab';
import { HomeShopChecklistsTab } from './homeshop/HomeShopChecklistsTab';
import { HomeShopCookModal } from './homeshop/HomeShopCookModal';

export const HomeShopPanel: React.FC<HomeShopPanelProps> = (props) => {
  const ctx = useHomeShop(props);
  const { groceryItems, recipes, reusableChecklists, setSubTab, subTab, wishlistItems } = ctx;
  return (
    <div className="space-y-4">
      {/* Sub-navigation (1-line scrollable pills on mobile, zero 4-line wrapping!) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-orbit-card border border-white/8 shrink-0">
          <button
            type="button"
            onClick={() => setSubTab('grocery')}
            className={`orbit-tap flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer min-h-[38px] ${
              subTab === 'grocery'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Pantry</span>
            <span className="hidden sm:inline">Grocery &amp; Pantry</span>
            <span className="font-mono-num">({groceryItems.filter((i) => i.stockStatus === 'out_of_stock' || i.stockStatus === 'running_low').length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('wishlist')}
            className={`orbit-tap flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer min-h-[38px] ${
              subTab === 'wishlist'
                ? 'bg-pink-500/20 text-pink-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Wishlist</span>
            <span className="hidden sm:inline">Long-Term Wishlist</span>
            <span className="font-mono-num">({wishlistItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('recipes')}
            className={`orbit-tap flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer min-h-[38px] ${
              subTab === 'recipes'
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ChefHat className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Recipes</span>
            <span className="hidden sm:inline">Recipes &amp; Cook Mode</span>
            <span className="font-mono-num">({recipes.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('checklists')}
            className={`orbit-tap flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer min-h-[38px] ${
              subTab === 'checklists'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Lists</span>
            <span className="hidden sm:inline">Reusable Checklists</span>
            <span className="font-mono-num">({reusableChecklists.length})</span>
          </button>
        </div>
      </div>
      <HomeShopGroceryTab ctx={ctx} />
      <HomeShopWishlistTab ctx={ctx} />
      <HomeShopRecipesTab ctx={ctx} />
      <HomeShopChecklistsTab ctx={ctx} />
      <HomeShopCookModal ctx={ctx} />
    </div>
  );
};
