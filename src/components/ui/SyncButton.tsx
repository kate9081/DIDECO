import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw, XCircle } from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "sonner";
import { InventoryItem } from "@/types";

interface SyncButtonProps {
  deptFilter: string; // "4", "24" o ""
}

export function SyncButton({ deptFilter }: SyncButtonProps) {
  const { setInventoryBulk } = useAppStore();
  const [isLoading, setIsLoading] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsLoading(false);
      toast.info("Sincronización detenida.");
    }
  };

  const handleSync = async () => {
    setIsLoading(true);

    const msg = deptFilter ? `Depto ${deptFilter}` : "Todos (4 y 24)";
    const toastId = toast.loading(`Sincronizando ${msg}...`);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const url = `http://localhost:3001/api/sincronizar?dept=${encodeURIComponent(
        deptFilter
      )}`;

      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error("Error de conexión con el servidor.");

      const result = await response.json();
      if (!result.success)
        throw new Error(result.error || "Error en base de datos.");

      const mappedItems: InventoryItem[] = result.data.map((item: any) => {
        // 🔒 NORMALIZACIÓN DEL DEPARTAMENTO
        const depto = Number(
          String(item.category ?? "")
            .replace(/\D/g, "")
            .trim()
        );

        return {
          id: String(item.id),
          code: String(item.id),
          name: item.name,
          description: item.name || "Sin descripción",
          year: item.purchaseDate
            ? new Date(item.purchaseDate).getFullYear()
            : new Date().getFullYear(),
          process: "Compra Ágil",
          address: "DIDECO",

          // 🔴 CLAVE PARA EL FILTRO
          department: depto,
          category: depto,

          section: "",
          purchasePrice: Number(item.price),
          internalOC: item.description,
          publicMarketOC: "",
          uploadDate: item.purchaseDate
            ? new Date(item.purchaseDate).toISOString()
            : new Date().toISOString(),
          quantityPurchased: Number(item.quantity),
          stock: Number(item.quantity),
          quantity: Number(item.quantity),
          price: Number(item.price),
          criticalStock: 5,
        };
      });

      setInventoryBulk(mappedItems);

      toast.success("Sincronización exitosa", {
        id: toastId,
        description: `${mappedItems.length} registros cargados.`,
      });
    } catch (error: any) {
      if (error.name === "AbortError") {
        toast.dismiss(toastId);
      } else {
        console.error(error);
        toast.error("Error", {
          id: toastId,
          description: error.message,
        });
      }
    } finally {
      if (abortControllerRef.current === controller) {
        setIsLoading(false);
        abortControllerRef.current = null;
      }
    }
  };

  if (isLoading) {
    return (
      <Button variant="destructive" onClick={handleStop} className="gap-2">
        <XCircle className="h-4 w-4" />
        Detener
      </Button>
    );
  }

  return (
    <Button
      variant="outline"
      onClick={handleSync}
      className="gap-2 border-blue-200 text-blue-700 hover:bg-blue-50"
    >
      <RefreshCw className="h-4 w-4" />
      Sincronizar SQL
    </Button>
  );
}
