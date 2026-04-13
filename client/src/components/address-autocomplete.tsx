import { useEffect, useRef, useState, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

let googleMapsLoaded = false;
let googleMapsLoading = false;
let loadCallbacks: (() => void)[] = [];

function loadGoogleMaps(apiKey: string): Promise<void> {
  if (googleMapsLoaded) return Promise.resolve();
  if (googleMapsLoading) {
    return new Promise((resolve) => {
      loadCallbacks.push(resolve);
    });
  }
  googleMapsLoading = true;
  return new Promise((resolve, reject) => {
    loadCallbacks.push(resolve);
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
    script.async = true;
    script.onload = () => {
      googleMapsLoaded = true;
      googleMapsLoading = false;
      loadCallbacks.forEach((cb) => cb());
      loadCallbacks = [];
    };
    script.onerror = () => {
      googleMapsLoading = false;
      reject(new Error("Failed to load Google Maps"));
    };
    document.head.appendChild(script);
  });
}

interface AddressAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onCoordinates?: (coords: { lat: number; lng: number } | null) => void;
  onBlur?: () => void;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
  required?: boolean;
  "data-testid"?: string;
}

export function AddressAutocomplete({
  value,
  onChange,
  onCoordinates,
  onBlur,
  name,
  placeholder = "123 Main St, City, State ZIP",
  disabled = false,
  className,
  id,
  required,
  "data-testid": testId,
}: AddressAutocompleteProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const [ready, setReady] = useState(false);

  const initAutocomplete = useCallback(() => {
    if (!inputRef.current || autocompleteRef.current) return;
    if (!window.google?.maps?.places) return;

    const autocomplete = new google.maps.places.Autocomplete(inputRef.current, {
      types: ["address"],
      fields: ["formatted_address", "geometry"],
    });

    autocomplete.addListener("place_changed", () => {
      const place = autocomplete.getPlace();
      if (place?.formatted_address) {
        onChange(place.formatted_address);
      }
      if (place?.geometry?.location && onCoordinates) {
        onCoordinates({
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng(),
        });
      }
    });

    autocompleteRef.current = autocomplete;
  }, [onChange, onCoordinates]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/public/google-places-key")
      .then((r) => r.json())
      .then(async (data: { key: string }) => {
        if (cancelled || !data.key) return;
        await loadGoogleMaps(data.key);
        if (!cancelled && googleMapsLoaded) {
          setReady(true);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (ready && googleMapsLoaded) {
      initAutocomplete();
    }
  }, [ready, initAutocomplete]);

  useEffect(() => {
    return () => {
      if (autocompleteRef.current && window.google?.maps?.event) {
        google.maps.event.clearInstanceListeners(autocompleteRef.current);
        autocompleteRef.current = null;
      }
    };
  }, []);

  return (
    <Input
      ref={inputRef}
      id={id}
      name={name}
      type="text"
      placeholder={placeholder}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
        if (onCoordinates) {
          onCoordinates(null);
        }
      }}
      onBlur={onBlur}
      disabled={disabled}
      required={required}
      className={cn(className)}
      data-testid={testId}
    />
  );
}
