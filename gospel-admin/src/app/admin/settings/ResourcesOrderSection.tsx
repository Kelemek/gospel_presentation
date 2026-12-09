"use client";

import { useCallback, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { logger } from "@/lib/logger";
import type { ResourceOrderItem } from "@/lib/types";
import {
  parseResourceOrder,
  isResourceOrderItemBibleReader,
  isResourceOrderItemMorningEveningLibrary,
  isResourceOrderItemSpurgeonLibrary,
  isResourceOrderItemCalvinLibrary,
  isResourceOrderItemHenryLibrary,
  isResourceOrderItemEdwardsLibrary,
} from "@/lib/types";
import { EDWARDS_SERMON_SLUG_POSTGREST_MATCH } from "@/lib/edwards/edwardsSlug";
import {
  isResourcesMenuPickableTemplateSlug,
  resourcesMenuTemplatePickerLabel,
} from "@/lib/resourcesMenuPickableTemplates";
import {
  applyResourceOrderDrop,
  categoryChildReactKey,
  categoryChildrenAsTopLevelItems,
  emptyCategory,
  isResourceOrderLibraryItem,
  orderContainsBibleReader,
  orderContainsCalvinLibrary,
  orderContainsHenryLibrary,
  orderContainsEdwardsLibrary,
  orderContainsMorningEveningLibrary,
  orderContainsSpurgeonLibrary,
  type ResourceOrderDragSource,
  type ResourceOrderDropTarget,
} from "@/lib/resourceOrderCategory";
import type { ResourceOrderCategoryChild } from "@/lib/types";
import SettingsSectionChevron from "@/components/admin/SettingsSectionChevron";
import { GripIcon } from "./GripIcon";

interface PublicTemplate {
  slug: string;
  title: string;
}

export function useResourcesOrderSection() {
  const [publicTemplates, setPublicTemplates] = useState<PublicTemplate[]>([]);
  const [orderItems, setOrderItems] = useState<ResourceOrderItem[]>([]);
  const [isSavingOrder, setIsSavingOrder] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<string | null>(null);
  const [dragSource, setDragSource] = useState<ResourceOrderDragSource | null>(null);
  const [dropTarget, setDropTarget] = useState<ResourceOrderDropTarget | null>(null);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [resourcesOrderSectionExpanded, setResourcesOrderSectionExpanded] = useState(false);

  const loadResourcesData = useCallback(async (supabase: ReturnType<typeof createClient>) => {

    // Pickable templates only (exclude sg/me/cv + Edwards sermons, not je* books). No row cap —
    // would omit profiles like lgal when thousands of sermon templates exist.
    const { data: templatesData, error: templatesError } = await supabase
      .from("profiles")
      .select("slug, title")
      .eq("is_template", true)
      .eq("is_public", true)
      .not("slug", "ilike", "sg%")
      .not("slug", "ilike", "me%")
      .not("slug", "ilike", "cv%")
      .not("slug", "match", EDWARDS_SERMON_SLUG_POSTGREST_MATCH)
      .order("title", { ascending: true });

    if (templatesError) {
      throw templatesError;
    }

    type ProfileSlugTitleRow = { slug: string; title: string | null };
    const rows = (templatesData ?? []) as ProfileSlugTitleRow[];

    const bySlug = new Map<string, PublicTemplate>();
    for (const r of rows) {
      const slug = r.slug?.trim();
      if (!slug || !isResourcesMenuPickableTemplateSlug(slug)) continue;
      if (!bySlug.has(slug)) {
        bySlug.set(slug, { slug, title: r.title || slug });
      }
    }
    const templates = [...bySlug.values()].sort((a, b) =>
      a.title.localeCompare(b.title, undefined, { sensitivity: "base" })
    );

    setPublicTemplates(templates);

    try {
      const { data } = await supabase
        .from("admin_settings")
        .select("public_template_order")
        .eq("id", 1)
        .single();
      const raw = (data as { public_template_order?: unknown } | null)?.public_template_order;
      setOrderItems(parseResourceOrder(raw));
    } catch {
      setOrderItems([]);
    }
  }, []);

  const handleSaveOrder = async (setError: (message: string | null) => void) => {
    setIsSavingOrder(true);
    setError(null);
    setOrderSuccess(null);
    try {
      const supabase = createClient();
      const { error: updateError } = await (supabase.from("admin_settings") as any)
        .update({ public_template_order: orderItems })
        .eq("id", 1);
      if (updateError) throw updateError;
      setOrderSuccess("Resources order saved.");
      setTimeout(() => setOrderSuccess(null), 3000);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save resources order. Please try again.";
      logger.error("Failed to save resources order:", err);
      setError(message);
    } finally {
      setIsSavingOrder(false);
    }
  };
  const handleDragStartTopLevel = (index: number) => {
    const item = orderItems[index];
    if (item.type === "template") {
      setDragSource({ kind: "template", slug: item.slug, topLevelIndex: index });
    } else {
      setDragSource({ kind: "top-level", index });
    }
  };

  const hasBibleReaderRow = orderContainsBibleReader(orderItems);
  const hasSpurgeonLibraryRow = orderContainsSpurgeonLibrary(orderItems);
  const hasMorningEveningLibraryRow = orderContainsMorningEveningLibrary(orderItems);
  const hasCalvinLibraryRow = orderContainsCalvinLibrary(orderItems);
  const hasHenryLibraryRow = orderContainsHenryLibrary(orderItems);
  const hasEdwardsLibraryRow = orderContainsEdwardsLibrary(orderItems);

  const addBibleReaderRow = () => {
    if (hasBibleReaderRow) return;
    setOrderItems((prev) => [...prev, { type: "bibleReader", title: "Bible Reader" }]);
  };

  const updateBibleReaderTitle = (index: number, title: string) => {
    setOrderItems((prev) =>
      prev.map((item, i) =>
        i === index && isResourceOrderItemBibleReader(item) ? { ...item, title } : item
      )
    );
  };

  const addSpurgeonLibraryRow = () => {
    if (hasSpurgeonLibraryRow) return;
    setOrderItems((prev) => [...prev, { type: "spurgeonLibrary", title: "Spurgeon sermons" }]);
  };

  const addMorningEveningLibraryRow = () => {
    if (hasMorningEveningLibraryRow) return;
    setOrderItems((prev) => [
      ...prev,
      { type: "morningEveningLibrary", title: "Spurgeon's Morning & Evening" },
    ]);
  };

  const updateSpurgeonLibraryTitle = (index: number, title: string) => {
    setOrderItems((prev) =>
      prev.map((item, i) =>
        i === index && isResourceOrderItemSpurgeonLibrary(item) ? { ...item, title } : item
      )
    );
  };

  const updateMorningEveningLibraryTitle = (index: number, title: string) => {
    setOrderItems((prev) =>
      prev.map((item, i) =>
        i === index && isResourceOrderItemMorningEveningLibrary(item) ? { ...item, title } : item
      )
    );
  };

  const addCalvinLibraryRow = () => {
    if (hasCalvinLibraryRow) return;
    setOrderItems((prev) => [...prev, { type: "calvinLibrary", title: "Calvin's Commentaries" }]);
  };

  const updateCalvinLibraryTitle = (index: number, title: string) => {
    setOrderItems((prev) =>
      prev.map((item, i) =>
        i === index && isResourceOrderItemCalvinLibrary(item) ? { ...item, title } : item
      )
    );
  };

  const addHenryLibraryRow = () => {
    if (hasHenryLibraryRow) return;
    setOrderItems((prev) => [
      ...prev,
      { type: "henryLibrary", title: "Matthew Henry's Commentary" },
    ]);
  };

  const updateHenryLibraryTitle = (index: number, title: string) => {
    setOrderItems((prev) =>
      prev.map((item, i) =>
        i === index && isResourceOrderItemHenryLibrary(item) ? { ...item, title } : item
      )
    );
  };

  const addEdwardsLibraryRow = () => {
    if (hasEdwardsLibraryRow) return;
    setOrderItems((prev) => [...prev, { type: "edwardsLibrary", title: "Jonathan Edwards sermons" }]);
  };

  const updateEdwardsLibraryTitle = (index: number, title: string) => {
    setOrderItems((prev) =>
      prev.map((item, i) =>
        i === index && isResourceOrderItemEdwardsLibrary(item) ? { ...item, title } : item
      )
    );
  };

  const handleDragStartCategoryTemplate = (e: React.DragEvent, categoryId: string, slug: string, indexInCategory: number) => {
    e.stopPropagation();
    setDragSource({ kind: "template", slug, categoryId, indexInCategory });
  };
  const handleDragStartCategoryChild = (e: React.DragEvent, categoryId: string, childIndex: number) => {
    e.stopPropagation();
    setDragSource({ kind: "categoryChild", categoryId, childIndex });
  };
  const canDropOnCategory = (source: ResourceOrderDragSource | null): boolean => {
    if (!source) return false;
    if (source.kind === "template" || source.kind === "categoryChild") return true;
    if (source.kind === "top-level") {
      const item = orderItems[source.index];
      return !!item && isResourceOrderLibraryItem(item);
    }
    return false;
  };
  const handleDragEnd = () => {
    setDragSource(null);
    setDropTarget(null);
  };
  const handleDragOverTopLevel = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (
      dragSource?.kind === "top-level" ||
      dragSource?.kind === "template" ||
      dragSource?.kind === "categoryChild"
    ) {
      setDropTarget({ kind: "top-level", index });
    }
  };
  const handleDragOverCategoryHeader = (e: React.DragEvent, categoryId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (canDropOnCategory(dragSource)) setDropTarget({ kind: "category", categoryId });
  };
  const handleDragOverCategoryChild = (e: React.DragEvent, categoryId: string, indexInCategory: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (canDropOnCategory(dragSource)) {
      setDropTarget({ kind: "category", categoryId, indexInCategory });
    }
  };
  const handleDragLeave = () => setDropTarget(null);

  const applyDrop = (target: ResourceOrderDropTarget) => {
    const source = dragSource;
    if (!source) return;
    setDropTarget(null);
    setDragSource(null);
    setOrderItems((prev) => applyResourceOrderDrop(prev, source, target));
  };

  const handleDropTopLevel = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    applyDrop({ kind: "top-level", index });
  };
  const handleDropCategoryHeader = (e: React.DragEvent, categoryId: string) => {
    e.preventDefault();
    e.stopPropagation();
    applyDrop({ kind: "category", categoryId });
  };
  const handleDropCategoryChild = (e: React.DragEvent, categoryId: string, indexInCategory: number) => {
    e.preventDefault();
    e.stopPropagation();
    applyDrop({ kind: "category", categoryId, indexInCategory });
  };

  const slugsInOrder = new Set<string>();
  orderItems.forEach((item) => {
    if (item.type === "template") slugsInOrder.add(item.slug);
    else if (item.type === "category") {
      item.children.forEach((c) => {
        if (c.type === "template") slugsInOrder.add(c.slug);
      });
    }
  });
  const availableTemplates = publicTemplates.filter(
    (t) => !slugsInOrder.has(t.slug) && isResourcesMenuPickableTemplateSlug(t.slug)
  );

  const addCategory = () => {
    setOrderItems((prev) => [
      ...prev,
      emptyCategory(crypto.randomUUID(), "New category"),
    ]);
  };

  const addTemplateToTopLevel = (slug: string) => {
    setOrderItems((prev) => [...prev, { type: "template", slug }]);
  };

  const updateCategoryName = (categoryId: string, name: string) => {
    setOrderItems((prev) =>
      prev.map((item) =>
        item.type === "category" && item.id === categoryId ? { ...item, name } : item
      )
    );
  };

  const addTemplateToCategory = (categoryId: string, slug: string) => {
    setOrderItems((prev) =>
      prev.map((item) =>
        item.type === "category" && item.id === categoryId
          ? { ...item, children: [...item.children, { type: "template" as const, slug }] }
          : item
      )
    );
  };

  const removeTemplateFromCategory = (categoryId: string, slug: string) => {
    setOrderItems((prev) =>
      prev.map((item) =>
        item.type === "category" && item.id === categoryId
          ? {
              ...item,
              children: item.children.filter(
                (c) => !(c.type === "template" && c.slug === slug)
              ),
            }
          : item
      )
    );
  };

  const removeCategoryChild = (categoryId: string, childIndex: number) => {
    setOrderItems((prev) =>
      prev.map((item) =>
        item.type === "category" && item.id === categoryId
          ? { ...item, children: item.children.filter((_, i) => i !== childIndex) }
          : item
      )
    );
  };

  const updateCategoryChildTitle = (
    categoryId: string,
    childIndex: number,
    title: string,
    childType: ResourceOrderCategoryChild["type"]
  ) => {
    setOrderItems((prev) =>
      prev.map((item) =>
        item.type === "category" && item.id === categoryId
          ? {
              ...item,
              children: item.children.map((c, i) =>
                i === childIndex && c.type === childType ? { ...c, title } : c
              ),
            }
          : item
      )
    );
  };

  const removeTopLevelTemplate = (index: number) => {
    setOrderItems((prev) => prev.filter((_, i) => i !== index));
  };

  const removeCategory = (categoryId: string) => {
    setOrderItems((prev) => {
      const cat = prev.find((i) => i.type === "category" && i.id === categoryId);
      if (cat?.type !== "category") return prev.filter((i) => !(i.type === "category" && i.id === categoryId));
      const promoted = categoryChildrenAsTopLevelItems(cat.children);
      const idx = prev.findIndex((i) => i.type === "category" && i.id === categoryId);
      const next = [...prev];
      next.splice(idx, 1, ...promoted);
      return next;
    });
  };

  const templateBySlug = new Map(publicTemplates.map((t) => [t.slug, t]));


  return {
    publicTemplates,
    orderItems,
    isSavingOrder,
    orderSuccess,
    dragSource,
    dropTarget,
    editingCategoryId,
    setEditingCategoryId,
    resourcesOrderSectionExpanded,
    setResourcesOrderSectionExpanded,
    loadResourcesData,
    handleSaveOrder,
    hasBibleReaderRow,
    hasSpurgeonLibraryRow,
    hasMorningEveningLibraryRow,
    hasCalvinLibraryRow,
    hasHenryLibraryRow,
    hasEdwardsLibraryRow,
    addBibleReaderRow,
    updateBibleReaderTitle,
    addSpurgeonLibraryRow,
    addMorningEveningLibraryRow,
    updateSpurgeonLibraryTitle,
    updateMorningEveningLibraryTitle,
    addCalvinLibraryRow,
    updateCalvinLibraryTitle,
    addHenryLibraryRow,
    updateHenryLibraryTitle,
    addEdwardsLibraryRow,
    updateEdwardsLibraryTitle,
    handleDragStartTopLevel,
    handleDragStartCategoryTemplate,
    handleDragStartCategoryChild,
    handleDragEnd,
    handleDragOverTopLevel,
    handleDragOverCategoryHeader,
    handleDragOverCategoryChild,
    handleDragLeave,
    handleDropTopLevel,
    handleDropCategoryHeader,
    handleDropCategoryChild,
    availableTemplates,
    addCategory,
    addTemplateToTopLevel,
    updateCategoryName,
    addTemplateToCategory,
    removeTemplateFromCategory,
    removeCategoryChild,
    updateCategoryChildTitle,
    removeTopLevelTemplate,
    removeCategory,
    templateBySlug,
  };
}

type ResourcesOrderSectionProps = ReturnType<typeof useResourcesOrderSection> & {
  setError: (message: string | null) => void;
};

export function ResourcesOrderSection(props: ResourcesOrderSectionProps) {
  const {
    publicTemplates,
    orderItems,
    isSavingOrder,
    resourcesOrderSectionExpanded,
    setResourcesOrderSectionExpanded,
    handleSaveOrder,
    setError,
    hasBibleReaderRow,
    hasSpurgeonLibraryRow,
    hasMorningEveningLibraryRow,
    hasCalvinLibraryRow,
    hasHenryLibraryRow,
    hasEdwardsLibraryRow,
    addBibleReaderRow,
    updateBibleReaderTitle,
    addSpurgeonLibraryRow,
    addMorningEveningLibraryRow,
    updateSpurgeonLibraryTitle,
    updateMorningEveningLibraryTitle,
    addCalvinLibraryRow,
    updateCalvinLibraryTitle,
    addHenryLibraryRow,
    updateHenryLibraryTitle,
    addEdwardsLibraryRow,
    updateEdwardsLibraryTitle,
    handleDragStartTopLevel,
    handleDragStartCategoryTemplate,
    handleDragStartCategoryChild,
    handleDragEnd,
    handleDragOverTopLevel,
    handleDragOverCategoryHeader,
    handleDragOverCategoryChild,
    handleDragLeave,
    handleDropTopLevel,
    handleDropCategoryHeader,
    handleDropCategoryChild,
    availableTemplates,
    addCategory,
    addTemplateToTopLevel,
    updateCategoryName,
    addTemplateToCategory,
    removeTemplateFromCategory,
    removeCategoryChild,
    updateCategoryChildTitle,
    removeTopLevelTemplate,
    removeCategory,
    templateBySlug,
    editingCategoryId,
    setEditingCategoryId,
    dropTarget,
  } = props;

  return (
<div className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
  <button
    type="button"
    id="resources-order-settings-trigger"
    className="w-full text-left px-6 sm:px-8 py-6 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 transition-colors"
    onClick={() => setResourcesOrderSectionExpanded((expanded) => !expanded)}
    aria-expanded={resourcesOrderSectionExpanded}
    aria-controls="resources-order-settings-panel"
  >
    <div className="min-w-0">
      <h2 className="text-2xl font-bold text-slate-900">Resources dropdown order</h2>
      <p className="text-slate-600 text-sm mt-2">
        Categories, Spurgeon sermons and Morning & Evening library rows, and templates in the Resources menu. Drag to reorder.
      </p>
    </div>
    <SettingsSectionChevron expanded={resourcesOrderSectionExpanded} />
  </button>
  {resourcesOrderSectionExpanded ? (
    <>
      <div id="resources-order-settings-panel" className="border-t border-slate-200 px-6 sm:px-8 py-6 space-y-4">
    {publicTemplates.length === 0 ? (
      <div className="w-full max-w-xl border border-slate-200 rounded-lg bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 text-sm text-slate-500">
          No public templates. Mark templates as public on the Templates page.
        </div>
      </div>
    ) : (
      <>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={addCategory}
            className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors"
          >
            Add category
          </button>
          <button
            type="button"
            onClick={addBibleReaderRow}
            disabled={hasBibleReaderRow}
            title={
              hasBibleReaderRow
                ? "Bible Reader row is already in the list"
                : "Add a Resources row that opens the Bible passage picker"
            }
            className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Add Bible Reader
          </button>
          <button
            type="button"
            onClick={addSpurgeonLibraryRow}
            disabled={hasSpurgeonLibraryRow}
            title={
              hasSpurgeonLibraryRow
                ? "Spurgeon library row is already in the list"
                : "Add a Resources row that opens the Spurgeon sermon finder"
            }
            className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Add Spurgeon library
          </button>
          <button
            type="button"
            onClick={addMorningEveningLibraryRow}
            disabled={hasMorningEveningLibraryRow}
            title={
              hasMorningEveningLibraryRow
                ? "Morning & Evening row is already in the list"
                : "Add a Resources row that opens the devotions calendar"
            }
            className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Add Morning &amp; Evening
          </button>
          <button
            type="button"
            onClick={addCalvinLibraryRow}
            disabled={hasCalvinLibraryRow}
            title={
              hasCalvinLibraryRow
                ? "Calvin library row is already in the list"
                : "Add a Resources row that opens the Calvin commentaries finder"
            }
            className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Add Calvin library
          </button>
          <button
            type="button"
            onClick={addHenryLibraryRow}
            disabled={hasHenryLibraryRow}
            title={
              hasHenryLibraryRow
                ? "Matthew Henry library row is already in the list"
                : "Add a Resources row that opens the Matthew Henry commentaries finder"
            }
            className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Add Matthew Henry library
          </button>
          <button
            type="button"
            onClick={addEdwardsLibraryRow}
            disabled={hasEdwardsLibraryRow}
            title={
              hasEdwardsLibraryRow
                ? "Edwards library row is already in the list"
                : "Add a Resources row that opens the Edwards Select Sermons finder"
            }
            className="px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Add Edwards library
          </button>
          <select
            value=""
            disabled={availableTemplates.length === 0}
            title={
              availableTemplates.length === 0
                ? "Every pickable public template is already in this list"
                : "Add a public template to the Resources menu"
            }
            onChange={(e) => {
              const slug = e.target.value;
              if (slug) addTemplateToTopLevel(slug);
              e.target.value = "";
            }}
            className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <option value="">
              {availableTemplates.length === 0
                ? "No templates to add"
                : "Add template to list..."}
            </option>
            {availableTemplates.map((t) => (
              <option key={t.slug} value={t.slug}>
                {resourcesMenuTemplatePickerLabel(publicTemplates, t)}
              </option>
            ))}
          </select>
        </div>
        <div className="w-full max-w-xl border border-slate-200 rounded-lg bg-white shadow-sm overflow-hidden" role="list">
          {orderItems.length === 0 ? (
            <div className="px-4 py-3 text-sm text-slate-500">
              No items yet. Add a category or add a template above.
            </div>
          ) : (
            orderItems.map((item, index) =>
              item.type === "template" ? (
                <div
                  key={`t-${item.slug}`}
                  draggable
                  onDragStart={() => handleDragStartTopLevel(index)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOverTopLevel(e, index)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDropTopLevel(e, index)}
                  className={`flex items-center gap-2 px-4 py-3 text-sm text-slate-700 border-b border-slate-100 last:border-b-0 transition-colors cursor-grab active:cursor-grabbing ${dropTarget?.kind === "top-level" && dropTarget.index === index ? "bg-blue-100 ring-1 ring-blue-300" : "hover:bg-slate-50"}`}
                >
                  <span className="shrink-0" aria-hidden>
                    <GripIcon />
                  </span>
                  <span className="min-w-0 truncate flex-1">
                    {templateBySlug.get(item.slug)?.title ?? item.slug}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeTopLevelTemplate(index)}
                    className="text-slate-400 hover:text-red-600 text-xs px-1"
                    aria-label="Remove"
                  >
                    Remove
                  </button>
                </div>
              ) : isResourceOrderItemSpurgeonLibrary(item) ? (
                <div
                  key={`spurgeon-${index}`}
                  draggable
                  onDragStart={() => handleDragStartTopLevel(index)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOverTopLevel(e, index)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDropTopLevel(e, index)}
                  className={`flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-slate-700 border-b border-slate-100 last:border-b-0 transition-colors cursor-grab active:cursor-grabbing ${dropTarget?.kind === "top-level" && dropTarget.index === index ? "bg-blue-100 ring-1 ring-blue-300" : "hover:bg-slate-50"}`}
                >
                  <span className="shrink-0" aria-hidden>
                    <GripIcon />
                  </span>
                  <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-violet-700">
                    Spurgeon library
                  </span>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateSpurgeonLibraryTitle(index, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 min-w-32 px-2 py-1 border border-slate-300 rounded text-slate-900 text-sm"
                    aria-label="Label shown in Resources menu"
                  />
                  <button
                    type="button"
                    onClick={() => removeTopLevelTemplate(index)}
                    className="text-slate-400 hover:text-red-600 text-xs px-1 ml-auto"
                    aria-label="Remove Spurgeon library row"
                  >
                    Remove
                  </button>
                </div>
              ) : isResourceOrderItemBibleReader(item) ? (
                <div
                  key={`bible-reader-${index}`}
                  draggable
                  onDragStart={() => handleDragStartTopLevel(index)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOverTopLevel(e, index)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDropTopLevel(e, index)}
                  className={`flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-slate-700 border-b border-slate-100 last:border-b-0 transition-colors cursor-grab active:cursor-grabbing ${dropTarget?.kind === "top-level" && dropTarget.index === index ? "bg-blue-100 ring-1 ring-blue-300" : "hover:bg-slate-50"}`}
                >
                  <span className="shrink-0" aria-hidden>
                    <GripIcon />
                  </span>
                  <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                    Bible Reader
                  </span>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateBibleReaderTitle(index, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 min-w-32 px-2 py-1 border border-slate-300 rounded text-slate-900 text-sm"
                    aria-label="Label shown in Resources menu"
                  />
                  <button
                    type="button"
                    onClick={() => removeTopLevelTemplate(index)}
                    className="text-slate-400 hover:text-red-600 text-xs px-1 ml-auto"
                    aria-label="Remove Bible Reader row"
                  >
                    Remove
                  </button>
                </div>
              ) : isResourceOrderItemMorningEveningLibrary(item) ? (
                <div
                  key={`morneve-${index}`}
                  draggable
                  onDragStart={() => handleDragStartTopLevel(index)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOverTopLevel(e, index)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDropTopLevel(e, index)}
                  className={`flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-slate-700 border-b border-slate-100 last:border-b-0 transition-colors cursor-grab active:cursor-grabbing ${dropTarget?.kind === "top-level" && dropTarget.index === index ? "bg-blue-100 ring-1 ring-blue-300" : "hover:bg-slate-50"}`}
                >
                  <span className="shrink-0" aria-hidden>
                    <GripIcon />
                  </span>
                  <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-amber-700">
                    Morning &amp; Evening
                  </span>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateMorningEveningLibraryTitle(index, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 min-w-32 px-2 py-1 border border-slate-300 rounded text-slate-900 text-sm"
                    aria-label="Label shown in Resources menu"
                  />
                  <button
                    type="button"
                    onClick={() => removeTopLevelTemplate(index)}
                    className="text-slate-400 hover:text-red-600 text-xs px-1 ml-auto"
                    aria-label="Remove Morning and Evening library row"
                  >
                    Remove
                  </button>
                </div>
              ) : isResourceOrderItemEdwardsLibrary(item) ? (
                <div
                  key={`edwards-${index}`}
                  draggable
                  onDragStart={() => handleDragStartTopLevel(index)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOverTopLevel(e, index)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDropTopLevel(e, index)}
                  className={`flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-slate-700 border-b border-slate-100 last:border-b-0 transition-colors cursor-grab active:cursor-grabbing ${dropTarget?.kind === "top-level" && dropTarget.index === index ? "bg-blue-100 ring-1 ring-blue-300" : "hover:bg-slate-50"}`}
                >
                  <span className="shrink-0" aria-hidden>
                    <GripIcon />
                  </span>
                  <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-sky-700">
                    Edwards library
                  </span>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateEdwardsLibraryTitle(index, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 min-w-32 px-2 py-1 border border-slate-300 rounded text-slate-900 text-sm"
                    aria-label="Label shown in Resources menu"
                  />
                  <button
                    type="button"
                    onClick={() => removeTopLevelTemplate(index)}
                    className="text-slate-400 hover:text-red-600 text-xs px-1 ml-auto"
                    aria-label="Remove Edwards library row"
                  >
                    Remove
                  </button>
                </div>
              ) : isResourceOrderItemCalvinLibrary(item) ? (
                <div
                  key={`calvin-${index}`}
                  draggable
                  onDragStart={() => handleDragStartTopLevel(index)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOverTopLevel(e, index)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDropTopLevel(e, index)}
                  className={`flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-slate-700 border-b border-slate-100 last:border-b-0 transition-colors cursor-grab active:cursor-grabbing ${dropTarget?.kind === "top-level" && dropTarget.index === index ? "bg-blue-100 ring-1 ring-blue-300" : "hover:bg-slate-50"}`}
                >
                  <span className="shrink-0" aria-hidden>
                    <GripIcon />
                  </span>
                  <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                    Calvin library
                  </span>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateCalvinLibraryTitle(index, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 min-w-32 px-2 py-1 border border-slate-300 rounded text-slate-900 text-sm"
                    aria-label="Label shown in Resources menu"
                  />
                  <button
                    type="button"
                    onClick={() => removeTopLevelTemplate(index)}
                    className="text-slate-400 hover:text-red-600 text-xs px-1 ml-auto"
                    aria-label="Remove Calvin library row"
                  >
                    Remove
                  </button>
                </div>
              ) : isResourceOrderItemHenryLibrary(item) ? (
                <div
                  key={`henry-${index}`}
                  draggable
                  onDragStart={() => handleDragStartTopLevel(index)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOverTopLevel(e, index)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDropTopLevel(e, index)}
                  className={`flex flex-wrap items-center gap-2 px-4 py-3 text-sm text-slate-700 border-b border-slate-100 last:border-b-0 transition-colors cursor-grab active:cursor-grabbing ${dropTarget?.kind === "top-level" && dropTarget.index === index ? "bg-blue-100 ring-1 ring-blue-300" : "hover:bg-slate-50"}`}
                >
                  <span className="shrink-0" aria-hidden>
                    <GripIcon />
                  </span>
                  <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-teal-700">
                    Matthew Henry library
                  </span>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateHenryLibraryTitle(index, e.target.value)}
                    onClick={(e) => e.stopPropagation()}
                    className="flex-1 min-w-32 px-2 py-1 border border-slate-300 rounded text-slate-900 text-sm"
                    aria-label="Label shown in Resources menu"
                  />
                  <button
                    type="button"
                    onClick={() => removeTopLevelTemplate(index)}
                    className="text-slate-400 hover:text-red-600 text-xs px-1 ml-auto"
                    aria-label="Remove Matthew Henry library row"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div
                  key={`c-${item.id}`}
                  draggable
                  onDragStart={() => handleDragStartTopLevel(index)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOverTopLevel(e, index)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDropTopLevel(e, index)}
                  className={`border-b border-slate-100 last:border-b-0 ${dropTarget?.kind === "top-level" && dropTarget.index === index ? "bg-blue-100 ring-1 ring-blue-300" : ""}`}
                >
                  <div
                    className={`flex items-center gap-2 px-4 py-3 text-sm text-slate-700 transition-colors cursor-grab active:cursor-grabbing ${dropTarget?.kind === "category" && dropTarget.categoryId === item.id && dropTarget.indexInCategory === undefined ? "bg-blue-100 ring-1 ring-blue-300" : "hover:bg-slate-50"}`}
                    onDragOver={(e) => handleDragOverCategoryHeader(e, item.id)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDropCategoryHeader(e, item.id)}
                  >
                    <span className="shrink-0" aria-hidden>
                      <GripIcon />
                    </span>
                    {editingCategoryId === item.id ? (
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => updateCategoryName(item.id, e.target.value)}
                        onBlur={() => setEditingCategoryId(null)}
                        onKeyDown={(e) => e.key === "Enter" && setEditingCategoryId(null)}
                        className="flex-1 min-w-0 px-2 py-1 border border-slate-300 rounded text-slate-900"
                        autoFocus
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingCategoryId(item.id)}
                        className="flex-1 min-w-0 truncate text-left font-medium"
                      >
                        {item.name}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeCategory(item.id)}
                      className="text-slate-400 hover:text-red-600 text-xs px-1"
                      aria-label="Remove category"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="bg-slate-50 pl-6 pr-4 pb-2">
                    {item.children.map((child, idx) =>
                      child.type === "template" ? (
                        <div
                          key={categoryChildReactKey(item.id, child, idx)}
                          draggable
                          onDragStart={(e) =>
                            handleDragStartCategoryTemplate(e, item.id, child.slug, idx)
                          }
                          onDragEnd={handleDragEnd}
                          onDragOver={(e) => handleDragOverCategoryChild(e, item.id, idx)}
                          onDragLeave={handleDragLeave}
                          onDrop={(e) => handleDropCategoryChild(e, item.id, idx)}
                          className={`flex items-center justify-between py-1.5 text-sm text-slate-600 cursor-grab active:cursor-grabbing ${dropTarget?.kind === "category" && dropTarget.categoryId === item.id && dropTarget.indexInCategory === idx ? "bg-blue-100 ring-1 ring-blue-300 rounded" : ""}`}
                        >
                          <span className="shrink-0 text-slate-400 mr-1" aria-hidden>
                            <GripIcon />
                          </span>
                          <span className="truncate flex-1">
                            {templateBySlug.get(child.slug)?.title ?? child.slug}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeTemplateFromCategory(item.id, child.slug)}
                            className="text-slate-400 hover:text-red-600 text-xs px-1"
                            aria-label="Remove from category"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div
                          key={categoryChildReactKey(item.id, child, idx)}
                          draggable
                          onDragStart={(e) => handleDragStartCategoryChild(e, item.id, idx)}
                          onDragEnd={handleDragEnd}
                          onDragOver={(e) => handleDragOverCategoryChild(e, item.id, idx)}
                          onDragLeave={handleDragLeave}
                          onDrop={(e) => handleDropCategoryChild(e, item.id, idx)}
                          className={`flex flex-wrap items-center gap-2 py-1.5 text-sm text-slate-600 cursor-grab active:cursor-grabbing ${dropTarget?.kind === "category" && dropTarget.categoryId === item.id && dropTarget.indexInCategory === idx ? "bg-blue-100 ring-1 ring-blue-300 rounded" : ""}`}
                        >
                          <span className="shrink-0 text-slate-400" aria-hidden>
                            <GripIcon />
                          </span>
                          <span
                            className={`shrink-0 text-xs font-semibold uppercase tracking-wide ${
                              child.type === "bibleReader"
                                ? "text-indigo-700"
                                : child.type === "spurgeonLibrary"
                                  ? "text-violet-700"
                                  : child.type === "morningEveningLibrary"
                                    ? "text-amber-700"
                                    : child.type === "edwardsLibrary"
                                      ? "text-sky-700"
                                      : child.type === "henryLibrary"
                                        ? "text-teal-700"
                                        : "text-emerald-700"
                            }`}
                          >
                            {child.type === "bibleReader"
                              ? "Bible Reader"
                              : child.type === "spurgeonLibrary"
                                ? "Spurgeon library"
                                : child.type === "morningEveningLibrary"
                                  ? "Morning & Evening"
                                  : child.type === "edwardsLibrary"
                                    ? "Edwards library"
                                    : child.type === "henryLibrary"
                                      ? "Matthew Henry library"
                                      : "Calvin library"}
                          </span>
                          <input
                            type="text"
                            value={child.title}
                            onChange={(e) =>
                              updateCategoryChildTitle(item.id, idx, e.target.value, child.type)
                            }
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 min-w-32 px-2 py-1 border border-slate-300 rounded text-slate-900 text-sm"
                            aria-label="Label shown in Resources menu"
                          />
                          <button
                            type="button"
                            onClick={() => removeCategoryChild(item.id, idx)}
                            className="text-slate-400 hover:text-red-600 text-xs px-1 ml-auto"
                            aria-label="Remove from category"
                          >
                            Remove
                          </button>
                        </div>
                      )
                    )}
                    <select
                      value=""
                      disabled={availableTemplates.length === 0}
                      onChange={(e) => {
                        const slug = e.target.value;
                        if (slug) addTemplateToCategory(item.id, slug);
                        e.target.value = "";
                      }}
                      className="mt-1 text-xs px-2 py-1 border border-slate-300 rounded bg-white text-slate-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <option value="">
                        {availableTemplates.length === 0
                          ? "No templates to add"
                          : "Add template to category..."}
                      </option>
                      {availableTemplates.map((t) => (
                        <option key={t.slug} value={t.slug}>
                          {resourcesMenuTemplatePickerLabel(publicTemplates, t)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )
            )
          )}
        </div>
      </>
    )}
      </div>
      {publicTemplates.length > 0 && (
        <div className="border-t border-slate-200 px-6 sm:px-8 py-6 flex justify-end">
          <button
            type="button"
            onClick={() => void handleSaveOrder(setError)}
            disabled={isSavingOrder}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white border border-blue-600 hover:border-blue-700 disabled:opacity-50 disabled:bg-slate-400 rounded-lg transition-all duration-200 shadow-sm hover:shadow-md font-medium flex items-center gap-2"
          >
            {isSavingOrder ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Saving...
              </>
            ) : (
              "Save order"
            )}
          </button>
        </div>
      )}
    </>
  ) : null}
</div>

  );
}
