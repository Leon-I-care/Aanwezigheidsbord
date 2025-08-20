import React, { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Phone, Search, Users, AlertTriangle, UserPlus, LogOut } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

/**
 * Swipeboard Aanwezigheidsbord – React prototype
 * -------------------------------------------------
 * - Home: Favorieten (meest gebruikte) + zoek je naam
 * - BHV-overzicht met naam + telefoon + (optionele) foto
 * - Overigen/aanwezig: iedereen die binnen is; swipe/klik om uit te checken
 * - Bezoeker aanmelden (voornaam, bedrijf, telefoon) – verschijnt in overzicht en kan uitchecken
 * - Calamiteitenmodus: in één scherm wie is er binnen (medewerkers + bezoekers)
 * - Volledige client-side demo met localStorage persistency
 */

// ---- Types
export type Person = {
  id: string;
  name: string;
  phone?: string;
  bhv?: boolean;
  favorite?: boolean;
  avatar?: string; // dataURL
  checkins?: number; // for sorting favorites
};

export type Presence = {
  id: string; // person id or visitor id prefixed
  type: "employee" | "visitor";
  name: string;
  phone?: string;
  company?: string;
  avatar?: string;
  since: number; // timestamp
};

// ---- Demo seed data
const seedEmployees: Person[] = [
  { id: "u1", name: "Jan Jansen", phone: "+31 6 1234 5678", bhv: true, favorite: true },
  { id: "u2", name: "Fatima Ali", phone: "+31 6 2345 6789", bhv: true, favorite: true },
  { id: "u3", name: "Pieter de Vries", favorite: true },
  { id: "u4", name: "Sanne Bakker" },
  { id: "u5", name: "Liu Wei" },
  { id: "u6", name: "Noa Visser" },
  { id: "u7", name: "Thomas Meijer" },
];

// ---- Local storage helpers
const LS_KEYS = {
  employees: "swipeboard_employees_v1",
  presence: "swipeboard_presence_v1",
};

function useLocalStorageState<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state]);
  return [state, setState] as const;
}

// ---- Utility
const initials = (name: string) =>
  name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

// ---- Main App
export default function SwipeboardApp() {
  const [employees, setEmployees] = useLocalStorageState<Person[]>(
    LS_KEYS.employees,
    seedEmployees
  );
  const [presence, setPresence] = useLocalStorageState<Presence[]>(
    LS_KEYS.presence,
    []
  );
  const [query, setQuery] = useState("");
  const [showEmergency, setShowEmergency] = useState(false);

  // Derived
  const bhvList = useMemo(() => employees.filter((e) => e.bhv), [employees]);
  const favorites = useMemo(
    () => employees.filter((e) => e.favorite).sort((a, b) => (b.checkins ?? 0) - (a.checkins ?? 0)),
    [employees]
  );
  const notFavorites = useMemo(
    () =>
      employees
        .filter((e) => !e.favorite)
        .filter((e) => e.name.toLowerCase().includes(query.toLowerCase())),
    [employees, query]
  );
  const present = presence.sort((a, b) => a.name.localeCompare(b.name));

  // Actions
  const checkInEmployee = (p: Person) => {
    if (presence.some((x) => x.id === p.id)) return; // already in
    setPresence([
      ...presence,
      { id: p.id, type: "employee", name: p.name, phone: p.phone, avatar: p.avatar, since: Date.now() },
    ]);
    setEmployees((prev) =>
      prev.map((e) => (e.id === p.id ? { ...e, checkins: (e.checkins ?? 0) + 1 } : e))
    );
  };

  const checkOutId = (id: string) => {
    setPresence((list) => list.filter((x) => x.id !== id));
  };

  const addVisitor = (name: string, company: string, phone?: string) => {
    const vid = `v_${Math.random().toString(36).slice(2, 9)}`;
    setPresence([
      ...presence,
      { id: vid, type: "visitor", name, company, phone, since: Date.now() },
    ]);
  };

  const setBhvAvatar = (id: string, dataUrl: string) => {
    setEmployees((prev) => prev.map((e) => (e.id === id ? { ...e, avatar: dataUrl } : e)));
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="max-w-6xl mx-auto p-4 md:p-6">
        <Header
          showEmergency={showEmergency}
          onToggleEmergency={() => setShowEmergency((v) => !v)}
          presentCount={present.length}
        />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <FavoritesSection
              favorites={favorites}
              onCheckIn={checkInEmployee}
            />

            <SearchSection
              query={query}
              setQuery={setQuery}
              people={notFavorites}
              onCheckIn={checkInEmployee}
            />

            <PresentSection
              present={present}
              onCheckOut={checkOutId}
            />
          </div>

          <div className="lg:col-span-1 space-y-6">
            <BHVSection
              bhv={bhvList}
              onSetAvatar={setBhvAvatar}
            />

            <VisitorForm onAdd={addVisitor} />
          </div>
        </div>

        <AnimatePresence>{showEmergency && (
          <EmergencyOverlay present={present} onClose={() => setShowEmergency(false)} />
        )}</AnimatePresence>
      </div>
    </div>
  );
}

function Header({ showEmergency, onToggleEmergency, presentCount }: { showEmergency: boolean; onToggleEmergency: () => void; presentCount: number; }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <div className="flex items-center gap-3">
        <Users className="w-6 h-6" />
        <h1 className="text-2xl md:text-3xl font-bold">Aanwezigheidsbord</h1>
        <span className="text-sm md:text-base px-2 py-1 rounded-full bg-emerald-100 text-emerald-700">{presentCount} binnen</span>
      </div>
      <Button onClick={onToggleEmergency} variant={showEmergency ? "destructive" : "default"} className="gap-2">
        <AlertTriangle className="w-4 h-4" /> {showEmergency ? "Sluit calamiteitenoverzicht" : "Calamiteitenoverzicht"}
      </Button>
    </div>
  );
}

function FavoritesSection({ favorites, onCheckIn }: { favorites: Person[]; onCheckIn: (p: Person) => void; }) {
  return (
    <section>
      <h2 className="text-xl font-semibold mb-3">Meest gebruikte aanwezigen</h2>
      {favorites.length === 0 ? (
        <p className="text-slate-500">Nog geen favorieten ingesteld.</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          {favorites.map((p) => (
            <Card key={p.id} className="cursor-pointer hover:shadow-md transition" onClick={() => onCheckIn(p)}>
              <CardContent className="p-4 flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={p.avatar} alt={p.name} />
                  <AvatarFallback>{initials(p.name)}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-medium leading-tight">{p.name}</div>
                  <div className="text-xs text-slate-500">Tap om in te klokken</div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

function SearchSection({ query, setQuery, people, onCheckIn }: { query: string; setQuery: (v: string) => void; people: Person[]; onCheckIn: (p: Person) => void; }) {
  return (
    <section>
      <h2 className="text-xl font-semibold mb-3">Zoek je naam</h2>
      <div className="flex items-center gap-2 mb-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Zoek medewerker…" className="pl-9" />
        </div>
      </div>
      {query && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          {people.map((p) => (
            <Card key={p.id} className="cursor-pointer hover:shadow-md transition" onClick={() => onCheckIn(p)}>
              <CardContent className="p-4 flex items-center gap-3">
                <Avatar className="h-10 w-10">
                  <AvatarImage src={p.avatar} alt={p.name} />
                  <AvatarFallback>{initials(p.name)}</AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-medium leading-tight">{p.name}</div>
                  <div className="text-xs text-slate-500">Tap om in te klokken</div>
                </div>
              </CardContent>
            </Card>
          ))}
          {people.length === 0 && (
            <div className="text-slate-500">Geen resultaten.</div>
          )}
        </div>
      )}
    </section>
  );
}

function useSwipe(onSwipeLeft: () => void, onSwipeRight: () => void) {
  const startX = useRef<number | null>(null);
  const threshold = 40; // px
  return {
    onTouchStart: (e: React.TouchEvent) => {
      startX.current = e.touches[0].clientX;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      if (startX.current == null) return;
      const dx = e.changedTouches[0].clientX - startX.current;
      if (dx < -threshold) onSwipeLeft();
      if (dx > threshold) onSwipeRight();
      startX.current = null;
    },
  } as const;
}

function PresentSection({ present, onCheckOut }: { present: Presence[]; onCheckOut: (id: string) => void; }) {
  return (
    <section>
      <h2 className="text-xl font-semibold mb-3">Aanwezig</h2>
      {present.length === 0 ? (
        <Card><CardContent className="p-6 text-slate-500">Niemand is momenteel ingecheckt.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {present.map((p) => (
            <PresentRow key={p.id} p={p} onCheckOut={() => onCheckOut(p.id)} />
          ))}
        </div>
      )}
    </section>
  );
}

function PresentRow({ p, onCheckOut }: { p: Presence; onCheckOut: () => void; }) {
  const [revealed, setRevealed] = useState(false);
  const swipeHandlers = useSwipe(
    () => setRevealed(true),
    () => setRevealed(false)
  );
  const sinceStr = new Date(p.since).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="relative">
      <div className={`absolute inset-y-0 right-0 flex items-stretch ${revealed ? "w-24" : "w-0"} overflow-hidden transition-all`}>
        <Button variant="destructive" className="rounded-none w-24" onClick={onCheckOut}>
          <LogOut className="w-4 h-4 mr-1" /> Uit
        </Button>
      </div>
      <Card {...swipeHandlers} onMouseLeave={() => setRevealed(false)} className="relative">
        <CardContent className="p-4 pr-28 flex items-center gap-3">
          <Avatar className="h-10 w-10">
            <AvatarImage src={p.avatar} alt={p.name} />
            <AvatarFallback>{initials(p.name)}</AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="font-medium truncate">{p.name}</div>
            <div className="text-xs text-slate-500 truncate">
              {p.type === "visitor" ? (p.company ? `${p.company} • ` : "Bezoeker • ") : "Medewerker • "}
              sinds {sinceStr}
            </div>
          </div>
          {p.phone && (
            <a href={`tel:${p.phone}`} className="text-slate-600 hover:text-slate-900" title="Bel">
              <Phone className="w-5 h-5" />
            </a>
          )}
          <div className="hidden md:block">
            <Button variant="outline" onClick={onCheckOut} className="ml-2">Uitchecken</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function BHVSection({ bhv, onSetAvatar }: { bhv: Person[]; onSetAvatar: (id: string, dataUrl: string) => void; }) {
  const handleUpload = (id: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => onSetAvatar(id, String(reader.result));
    reader.readAsDataURL(file);
  };

  return (
    <section>
      <h2 className="text-xl font-semibold mb-3">BHV'ers</h2>
      {bhv.length === 0 ? (
        <p className="text-slate-500">Nog geen BHV'ers ingesteld.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {bhv.map((p) => (
            <Card key={p.id}>
              <CardContent className="p-4 flex items-center gap-3">
                <Avatar className="h-12 w-12">
                  <AvatarImage src={p.avatar} alt={p.name} />
                  <AvatarFallback>{initials(p.name)}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{p.name}</div>
                  <div className="text-xs text-slate-500 truncate">{p.phone || "Geen telefoonnummer"}</div>
                </div>
                <a href={p.phone ? `tel:${p.phone}` : undefined} className="text-slate-600 hover:text-slate-900" title="Bel">
                  <Phone className="w-5 h-5" />
                </a>
              </CardContent>
              <div className="px-4 pb-4">
                <label className="text-xs text-slate-500">Foto (optioneel)</label>
                <Input type="file" accept="image/*" onChange={(e) => e.target.files && handleUpload(p.id, e.target.files[0])} />
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

function VisitorForm({ onAdd }: { onAdd: (name: string, company: string, phone?: string) => void; }) {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd(name.trim(), company.trim(), phone.trim() || undefined);
    setName("");
    setCompany("");
    setPhone("");
  };

  return (
    <section>
      <h2 className="text-xl font-semibold mb-3">Bezoeker aanmelden</h2>
      <Card>
        <CardContent className="p-4">
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label className="text-sm">Voornaam</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Voornaam" required />
            </div>
            <div>
              <label className="text-sm">Bedrijf</label>
              <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Bedrijfsnaam" />
            </div>
            <div>
              <label className="text-sm">Telefoonnummer</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="06…" />
            </div>
            <Button type="submit" className="w-full gap-2">
              <UserPlus className="w-4 h-4" /> Voeg bezoeker toe
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}

function EmergencyOverlay({ present, onClose }: { present: Presence[]; onClose: () => void; }) {
  return (
    <motion.div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="bg-white max-w-4xl w-full rounded-2xl shadow-2xl p-6" initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-amber-600" />
            <h3 className="text-2xl font-bold">Calamiteitenoverzicht</h3>
          </div>
          <Button variant="outline" onClick={onClose}>Sluiten</Button>
        </div>
        {present.length === 0 ? (
          <div className="text-slate-600">Niemand binnen.</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[70vh] overflow-auto pr-2">
            {present.map((p) => (
              <Card key={p.id}>
                <CardContent className="p-4 flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={p.avatar} alt={p.name} />
                    <AvatarFallback>{initials(p.name)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{p.name}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {p.type === "visitor" ? (p.company ? `${p.company} • ` : "Bezoeker • ") : "Medewerker • "}
                      sinds {new Date(p.since).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                  {p.phone && (
                    <a href={`tel:${p.phone}`} className="text-slate-600 hover:text-slate-900" title="Bel">
                      <Phone className="w-5 h-5" />
                    </a>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
