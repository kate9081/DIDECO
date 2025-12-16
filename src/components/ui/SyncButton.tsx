import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { useAppStore } from '@/store/useAppStore';
import { toast } from "sonner";
import { InventoryItem } from '@/types';

export function SyncButton() {
  const { setInventoryBulk } = useAppStore();
  const [isLoading, setIsLoading] = useState(false);

  const handleSync = async () => {
    setIsLoading(true);
    const toastId = toast.loading("Conectando con Servidor Municipal...");

    try {
      const response = await fetch('http://localhost:3001/api/sincronizar');
      
      if (!response.ok) {
        throw new Error("No hay conexión con el servidor interno.");
      }
      
      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Error desconocido en la base de datos.");
      }

      const itemsFromSql = result.data;

      // --- AQUÍ ESTABA EL ERROR DE MAPEO ---
      const mappedItems: InventoryItem[] = itemsFromSql.map((item: any) => ({
            id: String(item.id),
            code: String(item.id),
            
            // CORRECCIÓN 1: El nombre real (Obs_Linea) va en la descripción visual
            name: item.name, 
            description: item.name || 'Sin Descripción', 

            year: item.purchaseDate ? new Date(item.purchaseDate).getFullYear() : new Date().getFullYear(),
            process: 'Compra Ágil',
            address: 'DIDECO',
            department: item.category || 'General',
            section: '',
            purchasePrice: Number(item.price),

            // CORRECCIÓN 2: La info de la OC va en la columna de OC Interna
            internalOC: item.description, // El servidor manda la OC en este campo
            publicMarketOC: '', 

            uploadDate: item.purchaseDate ? new Date(item.purchaseDate).toISOString() : new Date().toISOString(),
            quantityPurchased: Number(item.quantity),
            stock: Number(item.quantity),
            
            category: item.category || 'General',
            quantity: Number(item.quantity),
            price: Number(item.price),
            criticalStock: 5
      }));

      setInventoryBulk(mappedItems);

      toast.success("Sincronización Exitosa", {
        id: toastId,
        description: `Se han cargado ${mappedItems.length} productos correctamente.`
      });

    } catch (error: any) {
      console.error(error);
      toast.error("Error de Sincronización", {
        id: toastId,
        description: "Verifica que estás conectado a la red municipal."
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button 
      variant="outline" 
      onClick={handleSync} 
      disabled={isLoading}
      className="gap-2 border-blue-200 text-blue-700 hover:bg-blue-50"
      title="Descargar datos desde SQL Server"
    >
      <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
      {isLoading ? 'Sincronizando...' : 'Sincronizar SQL'}
    </Button>
  );
}