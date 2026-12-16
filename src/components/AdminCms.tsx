import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Database,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Calendar,
  Settings,
  Package,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import {
  ADMIN_BOOTSTRAP_EMAILS,
  db,
  getWorkspaceAccessToken,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { ASSET_IMAGES, CATEGORY_LABELS, DEFAULT_INVENTORY } from '../data/seedData';
import { syncBookingToGoogleCalendar } from '../services/workspaceApi';
import type {
  BookingStatus,
  InventoryCategory,
  InventoryItem,
  RimStyle,
  ServiceBooking,
  SiteSettings,
} from '../types';

interface AdminCmsProps {
  user: User | null;
  isAdmin: boolean;
  inventory: InventoryItem[];
  hasCloudInventory: boolean;
  bookings: ServiceBooking[];
  siteSettings: SiteSettings;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRefreshData: () => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'Forged Matte Black Split-10', url: ASSET_IMAGES.rimForgedSplit },
  { label: 'Satin Bronze Concave Mesh', url: ASSET_IMAGES.rimBronzeMesh },
  { label: 'Machined Silver Twin-5 SUV', url: ASSET_IMAGES.rimMachinedSilver },
  { label: 'Winter Tire & Gunmetal Alloy', url: ASSET_IMAGES.winterPkg },
  { label: 'Brake & Undercar Service', url: ASSET_IMAGES.brakesRust },
  { label: 'Oshawa Service Bay', url: ASSET_IMAGES.heroBay },
];

const EMPTY_FORM: Omit<InventoryItem, 'id'> = {
  title: '',
  brand: '',
  category: 'winter-package',
  condition: 'New',
  season: 'Winter',
  size: '225/65R17 · 17x7.5',
  boltPattern: '5x114.3',
  centerBore: '64.1mm',
  offset: '+40mm',
  price: 1290,
  stockQty: 4,
  treadDepth: '10/32" (100% New)',
  rimStyle: 'split-10',
  finishColor: '#1a1c20',
  imageUrl: ASSET_IMAGES.rimForgedSplit,
  description: '',
  featured: false,
};

export function AdminCms({
  user,
  isAdmin,
  inventory,
  hasCloudInventory,
  bookings,
  siteSettings,
  onSignInGoogle,
  onSignOut,
  onRefreshData,
}: AdminCmsProps) {
  const [tab, setTab] = useState<'inventory' | 'bookings' | 'settings'>('inventory');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<InventoryItem, 'id'>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [settingsDraft, setSettingsDraft] = useState<SiteSettings>(siteSettings);
  const [calendarConfirmBooking, setCalendarConfirmBooking] = useState<ServiceBooking | null>(null);

  React.useEffect(() => {
    setSettingsDraft(siteSettings);
  }, [siteSettings]);

  if (!user) {
    return (
      <section className="max-w-[720px] mx-auto px-4 sm:px-6 py-16">
        <div className="bg-[#131518] border border-white/10 rounded-2xl p-8 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#FFB800]/15 border border-[#FFB800]/30 text-[#FFB800] mx-auto flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-white">Masters Tire Admin CMS</h2>
            <p className="text-sm text-zinc-400 mt-2 max-w-md mx-auto">
              Sign in with your authorized Google account to upload and update stock tires, rims, winter packages, store hours, and manage customer bookings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onSignInGoogle()}
            className="px-6 py-3 bg-white hover:bg-zinc-100 text-zinc-900 text-sm font-semibold rounded-xl inline-flex items-center gap-3 transition-colors"
          >
            <svg className="w-5 h-5" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            Sign in with Google
          </button>
        </div>
      </section>
    );
  }

  if (!isAdmin) {
    return (
      <section className="max-w-[720px] mx-auto px-4 sm:px-6 py-16">
        <div className="bg-[#131518] border border-white/10 rounded-2xl p-8 text-center space-y-4">
          <h2 className="text-xl font-bold text-white">Administrator Access Required</h2>
          <p className="text-sm text-zinc-400">
            Signed in as <span className="text-white">{user.email}</span>. Only authorized Masters Tire Oshawa administrators ({ADMIN_BOOTSTRAP_EMAILS.join(', ')} or added admin accounts) can modify live store inventory and view all customer bookings.
          </p>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="px-4 py-2 bg-white/10 hover:bg-white/15 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Sign Out & Switch Account
          </button>
        </div>
      </section>
    );
  }

  const handleSeedDefaultCatalog = async () => {
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      for (const item of DEFAULT_INVENTORY) {
        const { id, ...rest } = item;
        const payload = {
          ...rest,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        try {
          await setDoc(doc(db, 'inventory', id), payload);
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `inventory/${id}`);
        }
      }
      setStatusMsg(`Published ${DEFAULT_INVENTORY.length} starter Oshawa products to live Firestore database.`);
      await onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish starter inventory.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);

    const safeColor = /^#[0-9a-fA-F]{6}$/.test(form.finishColor)
      ? form.finishColor
      : '#1a1c20';

    const cleanFields = {
      title: form.title.trim().slice(0, 120),
      brand: form.brand.trim().slice(0, 60),
      category: form.category,
      condition: form.condition,
      season: form.season,
      size: form.size.trim().slice(0, 40),
      boltPattern: form.boltPattern.trim().slice(0, 32) || 'Universal Fit',
      centerBore: form.centerBore.trim().slice(0, 20) || 'N/A',
      offset: form.offset.trim().slice(0, 20) || 'N/A',
      price: Math.max(0, Math.min(50000, Number(form.price) || 0)),
      stockQty: Math.max(0, Math.min(10000, Number(form.stockQty) || 0)),
      treadDepth: form.treadDepth.trim().slice(0, 40) || '10/32"',
      rimStyle: form.rimStyle,
      finishColor: safeColor,
      imageUrl: form.imageUrl.trim().slice(0, 500) || ASSET_IMAGES.rimForgedSplit,
      description: form.description.trim().slice(0, 500),
      featured: Boolean(form.featured),
      updatedBy: user.uid,
    };

    if (cleanFields.title.length < 2 || cleanFields.brand.length < 1) {
      setErrorMsg('Title and Brand are required.');
      setSaving(false);
      return;
    }

    try {
      if (editingId && hasCloudInventory) {
        try {
          await updateDoc(doc(db, 'inventory', editingId), {
            ...cleanFields,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `inventory/${editingId}`);
        }
        setStatusMsg(`Updated "${cleanFields.title}" in live inventory.`);
      } else {
        const newId = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        try {
          await setDoc(doc(db, 'inventory', newId), {
            ...cleanFields,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `inventory/${newId}`);
        }
        setStatusMsg(`Added "${cleanFields.title}" to live inventory.`);
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
      await onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save inventory item.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (item: InventoryItem) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      try {
        await deleteDoc(doc(db, 'inventory', item.id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `inventory/${item.id}`);
      }
      setStatusMsg(`Removed "${item.title}" from Firestore inventory.`);
      await onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete item.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateBookingStatus = async (booking: ServiceBooking, nextStatus: BookingStatus) => {
    setErrorMsg(null);
    try {
      try {
        await updateDoc(doc(db, 'bookings', booking.id), {
          status: nextStatus,
          smsConfirmed: nextStatus === 'confirmed' || nextStatus === 'completed' ? true : booking.smsConfirmed,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${booking.id}`);
      }
      setStatusMsg(`Booking ${booking.confirmationCode} marked as ${nextStatus}.`);
      await onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update booking status.');
    }
  };

  const handleAdminCalendarSync = async () => {
    if (!calendarConfirmBooking) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      let token = getWorkspaceAccessToken();
      if (!token) {
        await onSignInGoogle();
        token = getWorkspaceAccessToken();
      }
      if (!token) {
        throw new Error('Google Calendar access token unavailable. Please re-authenticate.');
      }
      const res = await syncBookingToGoogleCalendar(token, calendarConfirmBooking);
      try {
        await updateDoc(doc(db, 'bookings', calendarConfirmBooking.id), {
          calendarEventId: res.eventId.slice(0, 200),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${calendarConfirmBooking.id}`);
      }
      setStatusMsg(`Synced booking ${calendarConfirmBooking.confirmationCode} to Google Calendar.`);
      setCalendarConfirmBooking(null);
      await onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Calendar sync failed.');
      setCalendarConfirmBooking(null);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        promoHeadline: settingsDraft.promoHeadline.trim().slice(0, 160),
        phone: settingsDraft.phone.trim().slice(0, 30),
        email: settingsDraft.email.trim().slice(0, 120),
        address: settingsDraft.address.trim().slice(0, 180),
        hours: settingsDraft.hours.trim().slice(0, 160),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(doc(db, 'siteSettings', 'oshawa'), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'siteSettings/oshawa');
      }
      setStatusMsg('Updated Oshawa store settings live across the website.');
      await onRefreshData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save store settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <p className="text-xs font-mono text-[#FFB800] mb-1">
            Authenticated Admin · {user.email}
          </p>
          <h2 className="text-3xl font-bold text-white tracking-tight">
            Masters Tire Inventory & Booking CMS
          </h2>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex p-1 bg-[#131518] border border-white/10 rounded-xl">
            <button
              type="button"
              onClick={() => setTab('inventory')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tab === 'inventory' ? 'bg-[#FFB800] text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              Inventory ({inventory.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('bookings')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tab === 'bookings' ? 'bg-[#FFB800] text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              Bookings ({bookings.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('settings')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                tab === 'settings' ? 'bg-[#FFB800] text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Store Info
            </button>
          </div>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="px-3.5 py-2 bg-white/8 hover:bg-white/14 text-zinc-200 text-xs font-medium rounded-xl inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-950/50 border border-red-500/30 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: INVENTORY MANAGER */}
      {tab === 'inventory' && (
        <div className="space-y-6">
          {!hasCloudInventory && (
            <div className="p-4 rounded-2xl bg-[#131518] border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-white">
                  Initialize Cloud Inventory in Firestore
                </div>
                <p className="text-xs text-zinc-400 mt-0.5">
                  The storefront is currently displaying the 8 starter Masters Tire Oshawa sets. Publish them to Firestore to edit quantities, pricing, and add custom items.
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSeedDefaultCatalog()}
                className="px-4 py-2.5 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-semibold rounded-xl inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <Database className="w-4 h-4" />
                Publish Starter Catalog to Firestore
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Add / Edit Item Form */}
            <form
              onSubmit={handleSaveItem}
              className="lg:col-span-5 bg-[#131518] border border-white/10 rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#FFB800]" />
                  {editingId ? 'Edit Inventory Item' : 'Upload New Rim / Tire / Package'}
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setForm(EMPTY_FORM);
                    }}
                    className="text-xs text-zinc-400 hover:text-white"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Product Title *</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Fast FC04 18x8.5 + Bridgestone Blizzak"
                    className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white focus:outline-none focus:border-[#FFB800]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Brand *</label>
                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={form.brand}
                      onChange={(e) => setForm({ ...form, brand: e.target.value })}
                      placeholder="Michelin / RTX"
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white focus:outline-none focus:border-[#FFB800]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Category</label>
                    <select
                      value={form.category}
                      onChange={(e) =>
                        setForm({ ...form, category: e.target.value as InventoryCategory })
                      }
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white focus:outline-none focus:border-[#FFB800]"
                    >
                      {Object.entries(CATEGORY_LABELS)
                        .filter(([k]) => k !== 'all')
                        .map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Condition</label>
                    <select
                      value={form.condition}
                      onChange={(e) =>
                        setForm({ ...form, condition: e.target.value as 'New' | 'Used' })
                      }
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white"
                    >
                      <option value="New">New</option>
                      <option value="Used">Used</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Season</label>
                    <select
                      value={form.season}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          season: e.target.value as InventoryItem['season'],
                        })
                      }
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white"
                    >
                      <option value="Winter">Winter</option>
                      <option value="Summer">Summer</option>
                      <option value="All-Season">All-Season</option>
                      <option value="All-Weather">All-Weather</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Spoke Design</label>
                    <select
                      value={form.rimStyle}
                      onChange={(e) =>
                        setForm({ ...form, rimStyle: e.target.value as RimStyle })
                      }
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white"
                    >
                      <option value="split-10">Split 10-Spoke</option>
                      <option value="mesh-y">Concave Mesh Y</option>
                      <option value="twin-5">Twin 5-Spoke</option>
                      <option value="forged-5">Forged 5-Spoke</option>
                      <option value="steelie">Winter Steelie</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Tire / Rim Size *</label>
                    <input
                      type="text"
                      required
                      maxLength={40}
                      value={form.size}
                      onChange={(e) => setForm({ ...form, size: e.target.value })}
                      placeholder="225/65R17 · 17x7.5"
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Tread / Set Info</label>
                    <input
                      type="text"
                      maxLength={40}
                      value={form.treadDepth}
                      onChange={(e) => setForm({ ...form, treadDepth: e.target.value })}
                      placeholder='9/32" (85%)'
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Bolt Pattern</label>
                    <input
                      type="text"
                      maxLength={32}
                      value={form.boltPattern}
                      onChange={(e) => setForm({ ...form, boltPattern: e.target.value })}
                      placeholder="5x114.3"
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Center Bore</label>
                    <input
                      type="text"
                      maxLength={20}
                      value={form.centerBore}
                      onChange={(e) => setForm({ ...form, centerBore: e.target.value })}
                      placeholder="64.1mm"
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Offset</label>
                    <input
                      type="text"
                      maxLength={20}
                      value={form.offset}
                      onChange={(e) => setForm({ ...form, offset: e.target.value })}
                      placeholder="+38mm"
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Price (CAD) *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      max={50000}
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Stock Qty *</label>
                    <input
                      type="number"
                      required
                      min={0}
                      max={10000}
                      value={form.stockQty}
                      onChange={(e) => setForm({ ...form, stockQty: Number(e.target.value) })}
                      className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">Finish Hex</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={form.finishColor}
                        onChange={(e) => setForm({ ...form, finishColor: e.target.value })}
                        className="w-8 h-8 rounded bg-transparent border-0 cursor-pointer"
                      />
                      <span className="text-[11px] font-mono text-zinc-400">{form.finishColor}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Studio Product Image</label>
                  <select
                    value={form.imageUrl}
                    onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                    className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white"
                  >
                    {IMAGE_PRESETS.map((p) => (
                      <option key={p.url} value={p.url}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] text-zinc-400 mb-1">Description</label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="Fitment notes, included hub rings, warranty, etc."
                    className="w-full px-3 py-2 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                    className="accent-[#FFB800]"
                  />
                  Feature on homepage spotlight
                </label>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 px-4 bg-[#FFB800] hover:bg-[#E5A400] disabled:opacity-60 text-black text-xs font-semibold rounded-xl transition-colors"
              >
                {saving ? 'Saving to Firestore...' : editingId ? 'Save Changes' : 'Add to Live Inventory'}
              </button>
            </form>

            {/* Current Inventory Table */}
            <div className="lg:col-span-7 bg-[#131518] border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-white/10 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">
                  Current Store Stock ({inventory.length})
                </h3>
                <span className="text-[11px] text-zinc-400">
                  {hasCloudInventory ? 'Live Firestore Sync' : 'Starter Preview Mode'}
                </span>
              </div>
              <div className="divide-y divide-white/8 max-h-[680px] overflow-y-auto">
                {inventory.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 flex items-center justify-between gap-4 hover:bg-white/[0.02]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-lg object-cover bg-zinc-900 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                          {CATEGORY_LABELS[item.category]} · {item.size} · ${item.price.toLocaleString()} · Qty {item.stockQty}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          const { id: _id, updatedBy: _u, ...rest } = item;
                          setForm(rest);
                        }}
                        className="p-2 bg-white/8 hover:bg-white/15 text-zinc-200 rounded-lg"
                        title="Edit item"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      {hasCloudInventory && (
                        <button
                          type="button"
                          onClick={() => void handleDeleteItem(item)}
                          className="p-2 bg-red-950/60 hover:bg-red-900/80 text-red-300 rounded-lg"
                          title="Delete item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SERVICE BOOKINGS DISPATCH */}
      {tab === 'bookings' && (
        <div className="bg-[#131518] border border-white/10 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-white/10 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">
              Oshawa Service Bay Appointments ({bookings.length})
            </h3>
            <span className="text-xs text-zinc-400">
              SMS verification & Google Calendar sync status
            </span>
          </div>

          {bookings.length === 0 ? (
            <div className="p-10 text-center text-sm text-zinc-400">
              No customer bookings recorded yet. Bookings placed via the Book Service tab will appear here immediately.
            </div>
          ) : (
            <div className="divide-y divide-white/8">
              {bookings.map((bk) => (
                <div
                  key={bk.id}
                  className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-white">{bk.serviceType}</span>
                      <span className="text-xs font-mono text-zinc-400">· {bk.confirmationCode}</span>
                      <span
                        className={`text-xs font-semibold ${
                          bk.status === 'confirmed'
                            ? 'text-emerald-400'
                            : bk.status === 'pending_sms'
                            ? 'text-amber-400'
                            : bk.status === 'completed'
                            ? 'text-sky-400'
                            : 'text-zinc-500'
                        }`}
                      >
                        · {bk.status === 'pending_sms' ? 'Pending SMS Reply' : bk.status}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-300 tabular-nums">
                      {bk.preferredDate} at {bk.preferredTime} · {bk.customerName} ({bk.customerPhone} · {bk.customerEmail})
                    </div>
                    <div className="text-xs text-zinc-400">
                      Vehicle: {bk.vehicleInfo} {bk.vin ? `· VIN ${bk.vin}` : ''} {bk.tireSize ? `· Size ${bk.tireSize}` : ''}
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      SMS: {bk.smsConfirmed ? `Confirmed (Replied "${bk.smsReplyText || '1'}")` : 'Not confirmed yet'} · Calendar:{' '}
                      {bk.calendarEventId ? 'Synced' : 'Not synced'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {!bk.calendarEventId && (
                      <button
                        type="button"
                        onClick={() => setCalendarConfirmBooking(bk)}
                        className="px-3 py-1.5 bg-white text-black hover:bg-zinc-200 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5"
                      >
                        <Calendar className="w-3.5 h-3.5 text-black" />
                        Sync Calendar
                      </button>
                    )}
                    <select
                      value={bk.status}
                      onChange={(e) =>
                        void handleUpdateBookingStatus(bk, e.target.value as BookingStatus)
                      }
                      className="px-3 py-1.5 bg-[#0A0B0D] border border-white/12 rounded-lg text-xs text-white"
                    >
                      <option value="pending_sms">Pending SMS</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: STORE INFO & PROMO BANNER */}
      {tab === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="max-w-2xl bg-[#131518] border border-white/10 rounded-2xl p-6 space-y-4"
        >
          <h3 className="text-base font-semibold text-white">
            Oshawa Storefront Details & Announcement
          </h3>
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Promo / Seasonal Notice</label>
            <input
              type="text"
              maxLength={160}
              value={settingsDraft.promoHeadline}
              onChange={(e) =>
                setSettingsDraft({ ...settingsDraft, promoHeadline: e.target.value })
              }
              className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Phone Number</label>
              <input
                type="text"
                maxLength={30}
                value={settingsDraft.phone}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Company Dispatch Email</label>
              <input
                type="email"
                maxLength={120}
                value={settingsDraft.email}
                onChange={(e) => setSettingsDraft({ ...settingsDraft, email: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Oshawa Address</label>
            <input
              type="text"
              maxLength={180}
              value={settingsDraft.address}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, address: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Operating Hours</label>
            <input
              type="text"
              maxLength={160}
              value={settingsDraft.hours}
              onChange={(e) => setSettingsDraft({ ...settingsDraft, hours: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-[#0A0B0D] border border-white/12 rounded-xl text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-semibold rounded-xl"
          >
            {saving ? 'Saving...' : 'Save Store Settings'}
          </button>
        </form>
      )}

      {/* Mandatory Confirmation Dialog for Admin Google Calendar Event Creation */}
      {calendarConfirmBooking && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#131518] border border-white/15 rounded-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-white">Add Booking to Google Calendar?</h3>
            <p className="text-xs text-zinc-300 leading-relaxed">
              Create a Google Calendar event for <strong className="text-white">{calendarConfirmBooking.customerName}</strong> — {calendarConfirmBooking.serviceType} on <strong className="text-white">{calendarConfirmBooking.preferredDate} at {calendarConfirmBooking.preferredTime}</strong>?
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCalendarConfirmBooking(null)}
                className="px-4 py-2 bg-white/8 text-zinc-200 text-xs rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleAdminCalendarSync()}
                className="px-4 py-2 bg-[#FFB800] hover:bg-[#E5A400] text-black text-xs font-semibold rounded-lg"
              >
                {saving ? 'Syncing...' : 'Confirm & Add Event'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
