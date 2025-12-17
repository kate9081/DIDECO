import { useState, useEffect } from 'react';
import MainLayout from '@/components/layout/MainLayout';
import { useAppStore } from '@/store/useAppStore';
import { useAuthStore } from '@/store/useAuthStore';
import { InventoryItem } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchInput } from '@/components/ui/search-input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from 'sonner';
import { Plus, Trash2, Edit, Filter, ChevronLeft, ChevronRight, Building } from 'lucide-react';
import { SyncButton } from '@/components/ui/SyncButton';

export default function Inventory() {
  // Conexión con el estado global (Store)
  const { inventory, addInventoryItem, updateInventoryItem, deleteInventoryItem } = useAppStore();
  const { user } = useAuthStore();

  // === GESTIÓN DE PERMISOS ===
  const p = user?.permissions || { create: false, read: false, update: false, delete: false };
  
  // Definimos qué puede hacer el usuario actual
  const canView = p.read || p.create || p.update || p.delete;
  const canCreate = p.create;
  const canUpdate = p.update;
  const canDelete = p.delete;

  // === ESTADOS DE FILTROS ===
  const [searchTerm, setSearchTerm] = useState('');
  const [filterYear, setFilterYear] = useState<string>('all');
  
  // CORRECCIÓN 1: Inicializamos como cadena vacía para el Input (vacío = ver todo)
  const [filterDepto, setFilterDepto] = useState<string>(''); 

  // === ESTADOS DE PAGINACIÓN ===
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;

  // === ESTADOS DEL DIÁLOGO (MODAL) ===
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  // === ESTADO DEL FORMULARIO ===
  const [formData, setFormData] = useState<Partial<InventoryItem>>({
    code: '',
    year: new Date().getFullYear(),
    process: '',
    description: '',
    address: '',
    department: '',
    section: '',
    purchasePrice: 0,
    internalOC: '',
    publicMarketOC: '',
    uploadDate: new Date().toISOString().split('T')[0],
    quantityPurchased: 0,
    stock: 0,
  });

  // Si el usuario no tiene permisos de lectura, bloqueamos la vista
  if (!canView) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-full text-gray-500 font-medium">
          Acceso restringido. No tienes permisos para ver el Inventario.
        </div>
      </MainLayout>
    );
  }

  // Efecto: Volver a la página 1 cuando se aplica un filtro
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterYear, filterDepto]);

  // Función para limpiar el formulario
  const resetForm = () => {
    setFormData({
      code: '',
      year: new Date().getFullYear(),
      process: '',
      description: '',
      address: '',
      department: '',
      section: '',
      purchasePrice: 0,
      internalOC: '',
      publicMarketOC: '',
      uploadDate: new Date().toISOString().split('T')[0],
      quantityPurchased: 0,
      stock: 0,
    });
    setEditingItem(null);
  };

  // Función para abrir el diálogo (Crear o Editar)
  const handleOpenDialog = (item?: InventoryItem) => {
    if (item) {
      // Modo Edición
      if (!canUpdate) {
        toast.error("No tienes permisos para editar.");
        return;
      }
      setEditingItem(item);
      setFormData(item);
    } else {
      // Modo Creación
      if (!canCreate) {
        toast.error("No tienes permisos para crear.");
        return;
      }
      resetForm();
    }
    setIsDialogOpen(true);
  };

  // Función para guardar (Submit)
  const handleSave = () => {
    // Validaciones básicas
    if (!formData.code || !formData.description) {
      toast.error('El Código y la Descripción son obligatorios');
      return;
    }

    const itemData = formData as InventoryItem;

    if (editingItem) {
      // Actualizar existente
      updateInventoryItem(editingItem.id, itemData);
      toast.success('Producto actualizado correctamente');
    } else {
      // Crear nuevo
      addInventoryItem({ ...itemData, id: crypto.randomUUID() });
      toast.success('Producto creado correctamente');
    }
    setIsDialogOpen(false);
    resetForm();
  };

  // Función para eliminar
  const handleDelete = (id: string) => {
    if (!canDelete) {
      toast.error("No tienes permisos para eliminar.");
      return;
    }
    if (confirm('¿Está seguro de eliminar este producto del inventario?')) {
      deleteInventoryItem(id);
      toast.success('Producto eliminado');
    }
  };

  // === LÓGICA DE FILTRADO ==
const filteredInventory = inventory.filter(item => {
  const matchesSearch =
    item.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.internalOC.toLowerCase().includes(searchTerm.toLowerCase());

  const matchesYear =
    filterYear === 'all' || item.year.toString() === filterYear;

  const deptoNumber = Number(filterDepto);

  const matchesDepto =
    !filterDepto ||
    (!isNaN(deptoNumber) && item.department === deptoNumber);

  return matchesSearch && matchesYear && matchesDepto;
});

  // === CÁLCULOS DE PAGINACIÓN ===
  const totalPages = Math.ceil(filteredInventory.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  
  const currentItems = filteredInventory.slice(startIndex, endIndex);

  // Obtener lista de años únicos disponibles en los datos
  const uniqueYears = Array.from(new Set(inventory.map(i => i.year))).sort((a, b) => b - a);

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* ENCABEZADO */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Mantenedor de Inventario</h2>
            <p className="text-gray-500 text-sm mt-1">
              Mostrando {filteredInventory.length} registros (Total: {inventory.length})
            </p>
          </div>
          <div className="flex gap-2">
            {/* Solo mostramos los botones si tiene permiso de CREAR */}
            {canCreate && (
              <>
                {/* Botón de Sincronización (Le pasamos lo que escribiste en el input) */}
                <SyncButton deptFilter={filterDepto} />
                
                <Button onClick={() => handleOpenDialog()}>
                  <Plus className="mr-2 h-4 w-4" />
                  Nuevo
                </Button>
              </>
            )}
          </div>
        </div>

        {/* BARRA DE BÚSQUEDA Y FILTROS */}
        <div className="flex flex-col sm:flex-row gap-4 items-center bg-white p-4 rounded-lg border shadow-sm">
          <SearchInput 
            value={searchTerm} 
            onChange={setSearchTerm} 
            placeholder="Buscar por código, descripción u OC..." 
          />
          
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Selector de Año */}
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={filterYear} onValueChange={setFilterYear}>
              <SelectTrigger className="w-[100px]">
                <SelectValue placeholder="Año" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                {uniqueYears.map(year => (
                  <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* CORRECCIÓN 2: Reemplazamos el Select por un INPUT de escritura */}
            <Building className="h-4 w-4 text-muted-foreground ml-2" />
            <Input 
                placeholder="N° Depto" 
                className="w-[100px]" 
                value={filterDepto}
                onChange={(e) => setFilterDepto(e.target.value)} 
            />
          </div>
        </div>

        {/* TABLA DE RESULTADOS */}
        <div className="rounded-md border bg-white">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Descripción</TableHead>
                <TableHead>Depto</TableHead>
                <TableHead>Año</TableHead>
                <TableHead>Precio</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>OC Interna</TableHead>
                {(canUpdate || canDelete) && <TableHead className="text-right">Acciones</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {currentItems.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                    No se encontraron productos que coincidan con los filtros.
                  </TableCell>
                </TableRow>
              ) : (
                currentItems.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium text-xs">{item.code}</TableCell>
                    <TableCell className="max-w-[300px] truncate text-xs" title={item.description}>
                        {item.description}
                    </TableCell>
                    
                    {/* Visualización del Departamento: Le agregamos "Depto" para que se vea bien */}
                    <TableCell className="text-xs font-semibold text-blue-600">
                        {item.department ? `Depto ${item.department}` : '-'}
                    </TableCell>
                    
                    <TableCell>{item.year}</TableCell>
                    <TableCell>
                        ${item.purchasePrice ? item.purchasePrice.toLocaleString('es-CL') : 0}
                    </TableCell>
                    <TableCell>
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                        (item.stock || 0) <= 5 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                      }`}>
                        {item.stock}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs">{item.internalOC || '-'}</TableCell>
                    
                    {/* ACCIONES (EDITAR / ELIMINAR) */}
                    {(canUpdate || canDelete) && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          {canUpdate && (
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => handleOpenDialog(item)}
                                title="Editar"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                className="text-red-500 hover:text-red-600" 
                                onClick={() => handleDelete(item.id)}
                                title="Eliminar"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* CONTROLES DE PAGINACIÓN */}
        <div className="flex items-center justify-between px-2 py-4">
          <div className="text-sm text-gray-500">
            Página {currentPage} de {totalPages || 1}
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} 
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Anterior
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} 
              disabled={currentPage === totalPages || totalPages === 0}
            >
              Siguiente
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>

        {/* DIÁLOGO (FORMULARIO) */}
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingItem ? 'Editar Producto' : 'Nuevo Producto'}</DialogTitle>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4">
              
              <div className="space-y-2">
                <Label>Código</Label>
                <Input 
                    value={formData.code} 
                    onChange={e => setFormData({...formData, code: e.target.value})} 
                />
              </div>
              
              <div className="space-y-2">
                <Label>Año</Label>
                <Input 
                    type="number" 
                    value={formData.year} 
                    onChange={e => setFormData({...formData, year: parseInt(e.target.value) || 0})} 
                />
              </div>
              
              <div className="space-y-2 md:col-span-2">
                <Label>Descripción (Obs_Linea)</Label>
                <Input 
                    value={formData.description} 
                    onChange={e => setFormData({...formData, description: e.target.value})} 
                />
              </div>
              
              <div className="space-y-2">
                <Label>Dirección</Label>
                <Input 
                    value={formData.address} 
                    onChange={e => setFormData({...formData, address: e.target.value})} 
                />
              </div>
              
              <div className="space-y-2">
                <Label>Departamento</Label>
                <Input 
                    value={formData.department} 
                    onChange={e => setFormData({...formData, department: e.target.value})} 
                    placeholder="Ej: 4"
                />
              </div>
              
              <div className="space-y-2">
                <Label>Sección</Label>
                <Input 
                    value={formData.section} 
                    onChange={e => setFormData({...formData, section: e.target.value})} 
                />
              </div>
              
              <div className="space-y-2">
                <Label>Precio Compra</Label>
                <Input 
                    type="number" 
                    value={formData.purchasePrice} 
                    onChange={e => setFormData({...formData, purchasePrice: parseInt(e.target.value) || 0})} 
                />
              </div>
              
              <div className="space-y-2">
                <Label>Orden de Compra Interna</Label>
                <Input 
                    value={formData.internalOC} 
                    onChange={e => setFormData({...formData, internalOC: e.target.value})} 
                />
              </div>
              
              <div className="space-y-2">
                <Label>Orden de Compra MP</Label>
                <Input 
                    value={formData.publicMarketOC} 
                    onChange={e => setFormData({...formData, publicMarketOC: e.target.value})} 
                />
              </div>
              
              <div className="space-y-2">
                <Label>Fecha Subida</Label>
                <Input 
                    type="date" 
                    value={formData.uploadDate} 
                    onChange={e => setFormData({...formData, uploadDate: e.target.value})} 
                />
              </div>
              
              <div className="space-y-2">
                <Label>Cantidad Comprada</Label>
                <Input 
                    type="number" 
                    value={formData.quantityPurchased} 
                    onChange={e => setFormData({...formData, quantityPurchased: parseInt(e.target.value) || 0})} 
                />
              </div>
              
              <div className="space-y-2">
                <Label>Stock Actual</Label>
                <Input 
                    type="number" 
                    value={formData.stock} 
                    onChange={e => setFormData({...formData, stock: parseInt(e.target.value) || 0})} 
                />
              </div>

            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
              <Button onClick={handleSave}>Guardar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}