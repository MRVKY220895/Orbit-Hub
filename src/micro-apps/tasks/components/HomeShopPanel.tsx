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
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-orbit-card border border-white/8">
          <button
            type="button"
            onClick={() => setSubTab('grocery')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'grocery'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Grocery &amp; Pantry ({groceryItems.filter((i) => i.stockStatus === 'out_of_stock' || i.stockStatus === 'running_low').length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('wishlist')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'wishlist'
                ? 'bg-pink-500/20 text-pink-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            Long-Term Wishlist ({wishlistItems.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('recipes')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'recipes'
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ChefHat className="w-3.5 h-3.5" />
            Recipes &amp; Cook Mode ({recipes.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('checklists')}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              subTab === 'checklists'
                ? 'bg-cyan-500/20 text-cyan-300'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Reusable Checklists ({reusableChecklists.length})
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
