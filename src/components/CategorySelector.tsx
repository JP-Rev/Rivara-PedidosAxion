import React from 'react';
import { useProducts } from '../context/ProductContext';

interface CategorySelectorProps {
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
}

const CategorySelector: React.FC<CategorySelectorProps> = ({
  selectedCategory,
  onSelectCategory
}) => {
  const { categories, loading } = useProducts();

  if (loading) {
    return (
      <div className="mb-6">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 w-24 bg-gray-200 animate-pulse rounded-full"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mb-6 sticky top-0 z-20 bg-gray-50 pt-2">
      <div className="flex overflow-x-auto hide-scrollbar gap-2 pb-2">
        {categories.map(category => (
          <button
            key={category}
            onClick={() => onSelectCategory(category)}
            className={`px-4 py-2 rounded-full transition-all duration-200 whitespace-nowrap text-sm font-medium ${
              selectedCategory === category
                ? 'bg-primary text-white shadow-md transform scale-105'
                : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200 hover:border-gray-300'
            }`}
          >
            {category}
          </button>
        ))}
      </div>
    </div>
  );
};

export default CategorySelector;