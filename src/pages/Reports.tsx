import { useState } from "react";
import MainLayout from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  FileSpreadsheet, 
  Search, 
  Edit, 
  Trash2, 
  Save, 
  AlertTriangle,
  Package,
  User,
  Briefcase,
  XCircle,
  Printer, 
  Eye // Icono de Ojo
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AidRecord, Beneficiary } from "@/types";
import * as XLSX from 'xlsx';
import { ReceiptModal } from "@/components/aid/ReceiptModal";

export default function Reports() {
  const { 
    aidRecords, 
    inventory,
    beneficiaries, 
    removeAidRecord, 
    updateAidRecord 
  } = useAppStore();
  
  // ESTADOS DE FILTROS
  const [filterPerson, setFilterPerson] = useState("");
  const [filterProfessional, setFilterProfessional] = useState("");
  const [filterDateStart, setFilterDateStart] = useState("");
  const [filterDateEnd, setFilterDateEnd] = useState("");
  const [filterInventory, setFilterInventory] = useState("");
  
  // ESTADOS MODALES
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AidRecord | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<AidRecord>>({});

  const [showDocumentModal, setShowDocumentModal] = useState(false);
  const [documentRecord, setDocumentRecord] = useState<AidRecord | null>(null);
  const [documentBeneficiary, setDocumentBeneficiary] = useState<Beneficiary | null>(null);

  // --- FILTRO: AYUDAS ENTREGADAS ---
  const filteredRecords = aidRecords.filter((record) => {
    const matchPerson = filterPerson === "" || 
      record.beneficiaryName.toLowerCase().includes(filterPerson.toLowerCase()) ||
      record.beneficiaryRut.toLowerCase().includes(filterPerson.toLowerCase());
    const matchProf = filterProfessional === "" ||
      (record.professionalName || "").toLowerCase().includes(filterProfessional.toLowerCase());
    const recordDate = record.date.split('T')[0];
    const matchStart = filterDateStart === "" || recordDate >= filterDateStart;
    const matchEnd = filterDateEnd === "" || recordDate <= filterDateEnd;
    return matchPerson && matchProf && matchStart && matchEnd;
  }).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // --- FILTRO: INVENTARIO GENERAL ---
  const filteredInventory = inventory.filter(item => 
    (item.name || item.description).toLowerCase().includes(filterInventory.toLowerCase())
  );

  // --- FILTRO: STOCK CRÍTICO ---
  const criticalStockItems = inventory.filter(i => i.quantity <= (i.criticalStock || 5));

  const handleClearFilters = () => {
    setFilterPerson("");
    setFilterProfessional("");
    setFilterDateStart("");
    setFilterDateEnd("");
  };

  const handleExportExcel = () => {
    const dataToExport = filteredRecords.map(r => ({
      'Folio': r.folio,
      'Fecha': r.date,
      'Beneficiario': r.beneficiaryName,
      'Ayuda': r.aidType,
      'Total': r.value
    }));
    const ws = XLSX.utils.json_to_sheet(dataToExport);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Reporte");
    XLSX.writeFile(wb, "Reporte_Dideco.xlsx");
    toast.success("Excel generado");
  };

  const handleDelete = (id: string, folio: string) => {
    if (confirm(`¿Eliminar registro Folio ${folio}?`)) {
      removeAidRecord(id);
      toast.success("Registro eliminado");
    }
  };

  const handleEditClick = (record: AidRecord) => {
    setEditingRecord(record);
    setEditFormData({
      date: record.date,
      quantity: record.quantity,
      value: record.value,
      notes: record.notes || record.detail || '',
      categoryName: record.categoryName || record.aidType
    });
    setIsEditModalOpen(true);
  };

  const handleViewDocument = (record: AidRecord) => {
    const ben = beneficiaries.find(b => b.rut === record.beneficiaryRut) || null;
    setDocumentRecord(record);
    setDocumentBeneficiary(ben);
    setShowDocumentModal(true);
  };

  const handleSaveChanges = () => {
    if (editingRecord && editFormData) {
      updateAidRecord(editingRecord.id, editFormData);
      toast.success("Registro actualizado");
      setIsEditModalOpen(false);
      setEditingRecord(null);
    }
  };

  return (
    <MainLayout>
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold text-gray-900">Reportes y Estadísticas</h1>
          <Button variant="outline" onClick={handleExportExcel} className="gap-2 bg-green-50 text-green-700 hover:bg-green-100 border-green-200">
            <FileSpreadsheet className="h-4 w-4" /> Exportar
          </Button>
        </div>

        <Tabs defaultValue="history" className="space-y-4">
          {/* TABS RESTAURADOS */}
          <TabsList className="grid w-full grid-cols-3 lg:w-[600px]">
            <TabsTrigger value="history">Ayudas Entregadas</TabsTrigger>
            <TabsTrigger value="inventory">Listado General</TabsTrigger>
            <TabsTrigger value="critical">Stock Crítico</TabsTrigger>
          </TabsList>

          {/* 1. HISTORIAL */}
          <TabsContent value="history">
            <Card>
              <CardHeader>
                <CardTitle>Historial de Entregas</CardTitle>
                <CardDescription>Busque por beneficiario, profesional o fecha.</CardDescription>
              </CardHeader>
              <CardContent>
                {/* FILTROS */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6 p-4 bg-gray-50 rounded-lg border">
                  <div className="md:col-span-1">
                    <Label className="text-xs text-gray-500">Beneficiario</Label>
                    <div className="relative"><User className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" /><Input className="pl-8" value={filterPerson} onChange={(e) => setFilterPerson(e.target.value)} /></div>
                  </div>
                  <div className="md:col-span-1">
                    <Label className="text-xs text-gray-500">Profesional</Label>
                    <div className="relative"><Briefcase className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" /><Input className="pl-8" value={filterProfessional} onChange={(e) => setFilterProfessional(e.target.value)} /></div>
                  </div>
                  <div className="md:col-span-1"><Label className="text-xs text-gray-500">Desde</Label><Input type="date" value={filterDateStart} onChange={(e) => setFilterDateStart(e.target.value)} /></div>
                  <div className="md:col-span-1"><Label className="text-xs text-gray-500">Hasta</Label><Input type="date" value={filterDateEnd} onChange={(e) => setFilterDateEnd(e.target.value)} /></div>
                  <div className="md:col-span-1 flex items-end"><Button variant="ghost" onClick={handleClearFilters} className="w-full text-red-500"><XCircle className="h-4 w-4 mr-2" />Limpiar</Button></div>
                </div>

                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Folio</TableHead>
                        <TableHead>Fecha</TableHead>
                        <TableHead>Beneficiario</TableHead>
                        <TableHead>Ayuda</TableHead>
                        <TableHead>Profesional</TableHead>
                        <TableHead className="text-right">Acciones</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRecords.map((record) => (
                        <TableRow key={record.id}>
                          <TableCell className="font-medium">{record.folio}</TableCell>
                          <TableCell>{new Date(record.date).toLocaleDateString('es-CL')}</TableCell>
                          <TableCell className="uppercase">{record.beneficiaryName}</TableCell>
                          <TableCell>{record.aidType}</TableCell>
                          <TableCell className="uppercase text-xs">{record.professionalName}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              
                              {/* NUEVOS BOTONES VER */}
                              <Button variant="ghost" size="icon" onClick={() => handleViewDocument(record)} title="Ver Documento" className="text-blue-500 hover:bg-blue-50">
                                <Eye className="h-4 w-4" />
                              </Button>
                              
                              <Button variant="ghost" size="icon" onClick={() => handleEditClick(record)} title="Editar"><Edit className="h-4 w-4 text-gray-400" /></Button>
                              <Button variant="ghost" size="icon" onClick={() => handleDelete(record.id, record.folio)} title="Eliminar"><Trash2 className="h-4 w-4 text-red-400" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 2. INVENTARIO */}
          <TabsContent value="inventory">
            <Card>
              <CardHeader>
                <CardTitle>Listado General de Productos</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="mb-4 max-w-sm relative">
                   <Search className="absolute left-2 top-2.5 h-4 w-4 text-gray-400" />
                   <Input className="pl-8" placeholder="Buscar..." value={filterInventory} onChange={(e) => setFilterInventory(e.target.value)} />
                </div>
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Producto</TableHead>
                        <TableHead>Categoría</TableHead>
                        <TableHead className="text-right">Stock</TableHead>
                        <TableHead>Estado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                       {filteredInventory.map((item) => (
                         <TableRow key={item.id}>
                           <TableCell>{item.name || item.description}</TableCell>
                           <TableCell>{item.category}</TableCell>
                           <TableCell className="text-right font-bold">{item.quantity}</TableCell>
                           <TableCell>{item.quantity <= 5 ? <span className="text-red-600 font-bold text-xs">CRÍTICO</span> : <span className="text-green-600 font-bold text-xs">NORMAL</span>}</TableCell>
                         </TableRow>
                       ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* 3. STOCK CRÍTICO */}
          <TabsContent value="critical">
             <Card className="border-red-200 bg-red-50/10">
              <CardHeader>
                <CardTitle className="text-red-600 flex items-center gap-2"><AlertTriangle className="h-5 w-5"/> Stock Crítico</CardTitle>
                <CardDescription>Productos con 5 unidades o menos.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border border-red-100 bg-white">
                  <Table>
                    <TableHeader><TableRow><TableHead>Producto</TableHead><TableHead className="text-right">Stock</TableHead></TableRow></TableHeader>
                    <TableBody>
                       {criticalStockItems.map((item) => (
                         <TableRow key={item.id} className="hover:bg-red-50">
                           <TableCell className="font-medium text-red-900">{item.name || item.description}</TableCell>
                           <TableCell className="text-right font-bold text-red-600">{item.quantity}</TableCell>
                         </TableRow>
                       ))}
                       {criticalStockItems.length === 0 && <TableRow><TableCell colSpan={2} className="text-center py-4 text-green-600">¡Todo bien! No hay stock crítico.</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* MODAL EDICIÓN */}
        <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>Editar Registro</DialogTitle></DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div><Label>Fecha</Label><Input type="date" value={editFormData.date} onChange={(e) => setEditFormData({...editFormData, date: e.target.value})} /></div>
                <div><Label>Valor</Label><Input type="number" value={editFormData.value} onChange={(e) => setEditFormData({...editFormData, value: Number(e.target.value)})} /></div>
              </div>
              <div><Label>Obs</Label><Textarea value={editFormData.notes} onChange={(e) => setEditFormData({...editFormData, notes: e.target.value})} /></div>
            </div>
            <DialogFooter><Button onClick={handleSaveChanges}>Guardar</Button></DialogFooter>
          </DialogContent>
        </Dialog>

        {/* MODAL DOCUMENTO */}
        <ReceiptModal 
            isOpen={showDocumentModal}
            onClose={() => setShowDocumentModal(false)}
            record={documentRecord}
            beneficiary={documentBeneficiary}
        />
      </div>
    </MainLayout>
  );
}