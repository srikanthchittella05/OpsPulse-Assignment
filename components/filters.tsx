"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronDown, Search } from "lucide-react";

export type DateBounds = { from: string; to: string };

type Props = {
  services: readonly string[];
  service: string;
  dates: DateBounds;
  available: boolean;
  dirty: boolean;
  canReset: boolean;
  onService: (value: string) => void;
  onDates: (value: DateBounds) => void;
  onApply: () => void;
  onReset: () => void;
};

export function Filters({ services, service, dates, available, dirty, canReset, onService, onDates, onApply, onReset }: Props) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const matches = services.filter((name) => name.includes(search.trim().toLowerCase()));
  const options = services.filter((name) => matches.includes(name) || name === service);
  const invalidRange = Boolean(dates.from && dates.to && dates.from > dates.to);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invalidRange && dirty) onApply();
  }

  return (
    <form className="surface filters" aria-label="Report filters" onSubmit={apply}>
      <div className="filter-service">
        <div className="field">
          <label htmlFor="service">Service</label>
          <div className="flex items-center gap-2">
            <div className="select-wrap">
              <select id="service" value={service} onChange={(event) => onService(event.target.value)} disabled={!available}>
                <option value="">All services</option>
                {options.map((name) => <option key={name}>{name}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </div>
            <button type="button" className="icon-button" aria-label="Search services" aria-expanded={searchOpen}
              aria-controls="service-search-panel" disabled={!available} onClick={() => {
                setSearchOpen(!searchOpen);
                if (searchOpen) setSearch("");
              }}>
              <Search size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
        <div id="service-search-panel" className="service-search" hidden={!searchOpen}>
          <label htmlFor="service-search" className="sr-only">Find in service list</label>
          <input id="service-search" type="search" placeholder="Find in service list" ref={searchRef}
            value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (matches.length === 1) {
                onService(matches[0]);
                setSearch("");
                setSearchOpen(false);
                document.getElementById("service")?.focus();
              }
            }} />
          {matches.length === 0 && <p className="text-sm text-muted" role="status">No matching services</p>}
        </div>
      </div>
      <div className="date-filters">
        <div className="field date-field">
          <label htmlFor="from">Start date</label>
          <input id="from" type="date" value={dates.from} disabled={!available} aria-invalid={invalidRange}
            aria-describedby={invalidRange ? "range-error" : undefined}
            onInput={(event) => onDates({ ...dates, from: event.currentTarget.value })} />
        </div>
        <div className="field date-field">
          <label htmlFor="to">End date</label>
          <input id="to" type="date" value={dates.to} disabled={!available} aria-invalid={invalidRange}
            aria-describedby={invalidRange ? "range-error" : undefined}
            onInput={(event) => onDates({ ...dates, to: event.currentTarget.value })} />
        </div>
        <button type="submit" className="secondary-button" disabled={!available || invalidRange || !dirty}>Apply dates</button>
      </div>
      {canReset && <button type="button" className="reset-button" onClick={() => {
        setSearch("");
        setSearchOpen(false);
        onReset();
      }}>Reset filters</button>}
      {invalidRange && <p className="filter-error" id="range-error" role="alert">Start date must be on or before end date.</p>}
    </form>
  );
}
