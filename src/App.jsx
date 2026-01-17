import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  onAuthStateChanged, 
  signInAnonymously, 
  signInWithCustomToken 
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  onSnapshot, 
  deleteDoc, 
  updateDoc,
  doc, 
  query, 
  orderBy, 
  serverTimestamp,
  writeBatch,
  getDocs
} from 'firebase/firestore';
import { 
  Plus, 
  Trash2, 
  TrendingUp, 
  DollarSign, 
  Package, 
  BarChart3, 
  Tag,
  ShoppingBag,
  CheckCircle2,
  X,
  Download,
  CalendarDays,
  UploadCloud,
  FileSpreadsheet,
  AlertTriangle,
  RotateCcw,
  Camera,
  Loader2,
  Pencil,
  Save,
  PieChart as PieChartIcon,
  Check
} from 'lucide-react';
// Import Recharts
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell 
} from 'recharts';

// --- Firebase Configuration & Initialization ---
// =================================================================================
// ★★★ 已填入您的設定 ★★★
// =================================================================================
const firebaseConfig = {
  apiKey: "AIzaSyDJndc2yLrUBq-K2KqvWLo4jR3Et6sdnWg",
  authDomain: "sneakerlog-b09fe.firebaseapp.com",
  projectId: "sneakerlog-b09fe",
  storageBucket: "sneakerlog-b09fe.firebasestorage.app",
  messagingSenderId: "807350177766",
  appId: "1:807350177766:web:3965365909118dd3521027",
  measurementId: "G-D6HZYJBS4K"
};
// =================================================================================

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
// 若在 StackBlitz，建議將 appId 改為固定字串，例如 const appId = 'my-sneaker-shop';
const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

// --- Constants ---
const PREDEFINED_BRANDS = ['Nike', 'Jordan', 'Adidas', 'New Balance', 'Asics', 'Salomon', 'Other'];
const COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#64748b']; // Colors for Pie Chart

// --- Helper Functions ---
const getTodayDateString = () => {
  return new Date().toISOString().split('T')[0];
};

const formatDate = (dateString) => {
  if (!dateString) return '-';
  return dateString.replace(/-/g, '/');
};

const detectBrand = (modelName) => {
  if (!modelName) return 'Other';
  const lower = modelName.toLowerCase();
  if (lower.includes('jordan') || lower.includes('aj') || lower.match(/\b\d{1,2}s?\b/)) return 'Jordan';
  if (lower.includes('yeezy') || lower.includes('adidas') || lower.includes('350') || lower.includes('700')) return 'Adidas';
  if (lower.includes('dunk') || lower.includes('force') || lower.includes('nike') || lower.includes('max')) return 'Nike';
  if (lower.includes('new balance') || lower.includes('nb') || lower.includes('2002') || lower.includes('990')) return 'New Balance';
  if (lower.includes('salomon') || lower.includes('xt-')) return 'Salomon';
  if (lower.includes('asics') || lower.includes('gel')) return 'Asics';
  if (lower.includes('crocs') || lower.includes('pollex')) return 'Crocs';
  return 'Other';
};

// --- Components ---

const StatCard = ({ title, value, icon: Icon, colorClass, subText }) => (
  <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between transition-all hover:shadow-md">
    <div>
      <p className="text-sm font-medium text-gray-500 mb-1">{title}</p>
      <h3 className="text-2xl font-bold text-gray-800">{value}</h3>
      {subText && <p className="text-xs text-gray-400 mt-1">{subText}</p>}
    </div>
    <div className={`p-3 rounded-full ${colorClass}`}>
      <Icon size={24} className="text-white" />
    </div>
  </div>
);

// --- Main Application ---
export default function App() {
  const [user, setUser] = useState(null);
  const [shoes, setShoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false); 

  // Notification State
  const [notification, setNotification] = useState(null); // { type: 'success'|'error', message: '' }

  // Delete Confirmation State
  const [deleteConfirm, setDeleteConfirm] = useState({ isOpen: false, type: null, id: null });

  // State for "Mark as Sold" inline edit
  const [sellingId, setSellingId] = useState(null);
  const [sellPriceInput, setSellPriceInput] = useState('');
  const [sellDateInput, setSellDateInput] = useState(getTodayDateString());

  // State for "Edit Details"
  const [updatingId, setUpdatingId] = useState(null);
  const [updateFormData, setUpdateFormData] = useState({
    model: '',
    size: '',
    condition: '',
    buyPrice: '',
    sellPrice: '', 
    sellDate: ''   
  });

  // State for Bulk Import
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importYear, setImportYear] = useState('2024');

  // State for Custom Brand Input
  const [isCustomBrand, setIsCustomBrand] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    brand: 'Nike',
    model: '',
    condition: '二手 (Used)',
    size: 'US 13',
    buyPrice: '',
    sellPrice: '',
    purchaseDate: getTodayDateString(), 
  });

  // Authentication
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (error) {
        console.error("Auth error:", error);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  // Data Fetching
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'artifacts', appId, 'users', user.uid, 'sneakers'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, 
      (snapshot) => {
        const shoeData = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        setShoes(shoeData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching data:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Notification Timer
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => {
        setNotification(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  const showNotification = (type, message) => {
    setNotification({ type, message });
  };

  // Handle Input Change
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // Handle Brand Selection Change
  const handleBrandChange = (e) => {
    const value = e.target.value;
    if (value === '__custom__') {
      setIsCustomBrand(true);
      setFormData(prev => ({ ...prev, brand: '' }));
    } else {
      setFormData(prev => ({ ...prev, brand: value }));
    }
  };

  // --- Edit Details Handlers ---
  const handleStartUpdate = (shoe) => {
    setSellingId(null);
    setUpdatingId(shoe.id);
    setUpdateFormData({
      model: shoe.model,
      size: shoe.size,
      condition: shoe.condition,
      buyPrice: shoe.buyPrice,
      sellPrice: shoe.sellPrice || '',
      sellDate: shoe.sellDate || ''
    });
  };

  const handleUpdateChange = (e) => {
    const { name, value } = e.target;
    setUpdateFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSaveUpdate = async (shoe) => {
    if (!user) return;
    
    try {
      const newBuyPrice = Number(updateFormData.buyPrice);
      const updates = {
        model: updateFormData.model,
        size: updateFormData.size,
        condition: updateFormData.condition,
        buyPrice: newBuyPrice
      };

      if (shoe.status === 'Sold') {
        const newSellPrice = Number(updateFormData.sellPrice);
        updates.sellPrice = newSellPrice;
        updates.sellDate = updateFormData.sellDate;
        updates.profit = newSellPrice - newBuyPrice;
      }

      await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'sneakers', shoe.id), updates);
      setUpdatingId(null);
      showNotification('success', '資料更新成功');
    } catch (error) {
      console.error("Error updating document: ", error);
      showNotification('error', '更新失敗');
    }
  };

  // AI Image Analysis
  const handleImageAnalysis = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setIsAnalyzing(true);
    e.target.value = null; 

    try {
      const base64Data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.onerror = error => reject(error);
      });

      // 注意：發布後若要使用 AI 功能，請在此填入您的 Gemini API Key，或保持空白
      const apiKey = ""; 
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
      
      const payload = {
        contents: [{
          parts: [
            { text: "Identify the sneaker brand and specific model name from this image. Return a JSON object with keys 'brand' and 'model'. 'brand' should be one of: Nike, Jordan, Adidas, New Balance, Asics, Salomon, Crocs, or Other. If the brand is not in this list, put the actual brand name in 'brand'. 'model' should be the specific name (e.g. 'AJ1 Chicago', 'Yeezy 350 V2')." },
            { inlineData: { mimeType: file.type, data: base64Data } }
          ]
        }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: {
              brand: { type: "STRING" },
              model: { type: "STRING" }
            }
          }
        }
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error('AI Service Error');

      const data = await response.json();
      const result = JSON.parse(data.candidates[0].content.parts[0].text);

      if (result.brand && result.model) {
        let finalBrand = result.brand;
        let isCustom = false;

        if (!PREDEFINED_BRANDS.includes(result.brand)) {
             const detected = detectBrand(result.brand + " " + result.model);
             if (detected !== 'Other') {
                 finalBrand = detected;
             } else {
                 isCustom = true;
             }
        }

        if (isCustom) setIsCustomBrand(true);
        else setIsCustomBrand(false);

        setFormData(prev => ({
          ...prev,
          brand: finalBrand,
          model: result.model
        }));
        showNotification('success', 'AI 辨識成功');
      }

    } catch (error) {
      console.error("AI Analysis failed:", error);
      showNotification('error', 'AI 辨識失敗，請手動輸入');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) return;
    setIsSubmitting(true);

    try {
      const isSold = formData.sellPrice && Number(formData.sellPrice) > 0;
      const finalBrand = formData.brand.trim() || 'Other';

      const newDoc = {
        brand: finalBrand,
        model: formData.model,
        condition: formData.condition,
        size: formData.size,
        buyPrice: Number(formData.buyPrice),
        purchaseDate: formData.purchaseDate,
        sellPrice: isSold ? Number(formData.sellPrice) : null,
        sellDate: isSold ? getTodayDateString() : null, 
        profit: isSold ? Number(formData.sellPrice) - Number(formData.buyPrice) : null,
        status: isSold ? 'Sold' : 'In Stock',
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'sneakers'), newDoc);

      setFormData({
        brand: 'Nike',
        model: '',
        condition: '二手 (Used)',
        size: 'US 13',
        buyPrice: '',
        sellPrice: '',
        purchaseDate: getTodayDateString(),
      });
      setIsCustomBrand(false);
      showNotification('success', '紀錄新增成功');
    } catch (error) {
      console.error("Error adding document: ", error);
      showNotification('error', '新增失敗');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBulkImport = async () => {
    if (!user || !importText.trim()) return;
    setIsSubmitting(true);

    try {
      const batch = writeBatch(db);
      const lines = importText.trim().split('\n');
      let count = 0;

      for (let line of lines) {
        const cleanLine = line.replace(/[$,]/g, '').replace(/\t/g, ','); 
        let parts = line.includes('\t') ? line.split('\t') : line.split(/[,\s]+/);
        parts = parts.map(p => p.trim()).filter(p => p);

        if (parts.length < 2) continue;

        const model = parts[0];
        const buyPrice = Number(parts[1].replace(/[^0-9.]/g, ''));
        const sellPrice = parts.length > 2 ? Number(parts[2].replace(/[^0-9.]/g, '')) : null;
        
        if (!model || isNaN(buyPrice)) continue;

        const isSold = sellPrice && sellPrice > 0;
        const brand = detectBrand(model);
        const defaultDate = `${importYear}-01-01`;

        const newDocRef = doc(collection(db, 'artifacts', appId, 'users', user.uid, 'sneakers'));
        batch.set(newDocRef, {
          brand: brand,
          model: model,
          condition: '二手 (Used)',
          size: '-',
          buyPrice: buyPrice,
          purchaseDate: defaultDate,
          sellPrice: isSold ? sellPrice : null,
          sellDate: isSold ? defaultDate : null,
          profit: isSold ? sellPrice - buyPrice : null,
          status: isSold ? 'Sold' : 'In Stock',
          createdAt: serverTimestamp()
        });
        count++;
      }

      await batch.commit();
      showNotification('success', `成功匯入 ${count} 筆資料`);
      setIsImportModalOpen(false);
      setImportText('');
    } catch (error) {
      console.error("Import error:", error);
      showNotification('error', '匯入失敗，請檢查格式');
    } finally {
      setIsSubmitting(false);
    }
  };

  // --- Deletion Logic ---

  const handleDeleteRequest = (id) => {
    setDeleteConfirm({ isOpen: true, type: 'single', id });
  };

  const handleDeleteAllRequest = () => {
    setDeleteConfirm({ isOpen: true, type: 'all', id: null });
  };

  const executeDelete = async () => {
    if (!user) return;
    setIsSubmitting(true);
    
    try {
      if (deleteConfirm.type === 'single' && deleteConfirm.id) {
         await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'sneakers', deleteConfirm.id));
         showNotification('success', '已刪除');
      } else if (deleteConfirm.type === 'all') {
        const q = query(collection(db, 'artifacts', appId, 'users', user.uid, 'sneakers'));
        const snapshot = await getDocs(q);
        const batch = writeBatch(db);
        snapshot.docs.forEach((doc) => { batch.delete(doc.ref); });
        await batch.commit();
        showNotification('success', '所有資料已清空');
      }
      setDeleteConfirm({ isOpen: false, type: null, id: null });
    } catch (error) {
      console.error("Delete error:", error);
      showNotification('error', '刪除失敗');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMarkAsSold = async (shoe) => {
    if (!sellPriceInput || Number(sellPriceInput) <= 0 || !sellDateInput) return;
    
    try {
      const sellPrice = Number(sellPriceInput);
      const profit = sellPrice - shoe.buyPrice;
      
      await updateDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'sneakers', shoe.id), {
        sellPrice: sellPrice,
        profit: profit,
        status: 'Sold',
        sellDate: sellDateInput
      });
      
      setSellingId(null);
      setSellPriceInput('');
      setSellDateInput(getTodayDateString());
      showNotification('success', '已標記為售出');
    } catch (error) {
      console.error("Error updating document: ", error);
      showNotification('error', '操作失敗');
    }
  };

  const handleExport = () => {
    if (shoes.length === 0) return;
    const headers = ["品牌", "款式", "尺寸", "狀況", "狀態", "購入日期", "購入成本", "售出日期", "售出價格", "利潤"];
    const rows = shoes.map(shoe => [
      shoe.brand, shoe.model, shoe.size, shoe.condition,
      shoe.status === 'Sold' ? '已售出' : '庫存中',
      shoe.purchaseDate || '-', shoe.buyPrice,
      shoe.sellDate || '-', shoe.sellPrice || 0, shoe.profit || 0
    ]);
    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `sneaker_report_${getTodayDateString()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification('success', '報表下載中');
  };

  const stats = useMemo(() => {
    const soldShoes = shoes.filter(s => s.status === 'Sold');
    const inStockShoes = shoes.filter(s => s.status !== 'Sold');
    const totalSoldCost = soldShoes.reduce((acc, curr) => acc + (curr.buyPrice || 0), 0);
    const totalInventoryCost = inStockShoes.reduce((acc, curr) => acc + (curr.buyPrice || 0), 0);
    const totalRevenue = soldShoes.reduce((acc, curr) => acc + (curr.sellPrice || 0), 0);
    const totalProfit = totalRevenue - totalSoldCost;
    const avgProfit = soldShoes.length > 0 ? totalProfit / soldShoes.length : 0;
    return { totalInventoryCost, totalRevenue, totalProfit, avgProfit, soldCount: soldShoes.length, stockCount: inStockShoes.length };
  }, [shoes]);

  // --- Chart Data Preparation ---
  const chartData = useMemo(() => {
    // 1. Monthly Trends
    const monthlyStats = {};
    shoes.forEach(shoe => {
      if (shoe.status === 'Sold' && shoe.sellDate) {
        // Format YYYY-MM
        const monthKey = shoe.sellDate.substring(0, 7); 
        if (!monthlyStats[monthKey]) {
          monthlyStats[monthKey] = { name: monthKey, revenue: 0, profit: 0 };
        }
        monthlyStats[monthKey].revenue += (shoe.sellPrice || 0);
        monthlyStats[monthKey].profit += (shoe.profit || 0);
      }
    });
    // Convert to array and sort by date
    const monthlyData = Object.values(monthlyStats).sort((a, b) => a.name.localeCompare(b.name));

    // 2. Brand Distribution (Profit)
    const brandStats = {};
    shoes.forEach(shoe => {
      if (shoe.status === 'Sold') {
        const brand = shoe.brand || 'Other';
        if (!brandStats[brand]) {
          brandStats[brand] = { name: brand, value: 0 };
        }
        brandStats[brand].value += (shoe.profit || 0);
      }
    });
    const brandData = Object.values(brandStats)
      .filter(item => item.value > 0) 
      .sort((a, b) => b.value - a.value);

    return { monthlyData, brandData };
  }, [shoes]);

  const formatCurrency = (num) => {
    return new Intl.NumberFormat('zh-TW', { style: 'currency', currency: 'TWD', maximumFractionDigits: 0 }).format(num);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  const hasSales = shoes.some(s => s.status === 'Sold');

  return (
    <div className="min-h-screen bg-gray-50 font-sans text-gray-800">

      {/* Notification Toast */}
      {notification && (
        <div className={`fixed top-4 right-4 z-[60] px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 transition-all transform animate-in slide-in-from-top-2 ${
          notification.type === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
        }`}>
          {notification.type === 'success' ? <Check size={20} /> : <AlertTriangle size={20} />}
          <p className="font-medium text-sm">{notification.message}</p>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm.isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
           <div className="bg-white rounded-2xl w-full max-w-sm p-6 shadow-xl text-center">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <AlertTriangle className="text-red-600" size={24} />
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                  {deleteConfirm.type === 'all' ? '刪除所有紀錄？' : '刪除此筆紀錄？'}
              </h3>
              <p className="text-gray-500 text-sm mb-6">
                  此動作無法復原，確定要繼續嗎？
              </p>
              <div className="flex gap-3">
                   <button 
                      onClick={() => setDeleteConfirm({ isOpen: false, type: null, id: null })}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50 font-medium"
                   >
                      取消
                   </button>
                   <button 
                      onClick={executeDelete}
                      disabled={isSubmitting}
                      className="flex-1 px-4 py-2 bg-red-600 text-white rounded-xl hover:bg-red-700 font-bold"
                   >
                      {isSubmitting ? '刪除中...' : '確認刪除'}
                   </button>
              </div>
           </div>
        </div>
      )}
      
      {/* Import Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg p-6 shadow-xl">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <FileSpreadsheet className="text-green-600" />
                大量匯入資料
              </h3>
              <button onClick={() => setIsImportModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            {/* ... Modal Content ... */}
            <div className="space-y-4">
              <div className="bg-blue-50 p-3 rounded-lg text-sm text-blue-800">
                <p className="font-bold mb-1">格式說明：</p>
                <p>請直接從 Excel 複製貼上，格式順序為：</p>
                <code className="bg-white px-2 py-1 rounded border border-blue-200 block mt-1">名稱 [空格/Tab] 購入成本 [空格/Tab] 售出價格(可選)</code>
                <p className="mt-2 text-xs opacity-75">例如：<br/>AJ1 Chicago 5000 8000<br/>Dunk Panda 3000</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">選擇這些資料的年份</label>
                <select 
                  value={importYear} 
                  onChange={(e) => setImportYear(e.target.value)}
                  className="w-full rounded-lg border-gray-300 border p-2.5 bg-white"
                >
                  <option value="2024">2024年</option>
                  <option value="2025">2025年</option>
                  <option value={new Date().getFullYear()}>{new Date().getFullYear()} (今年)</option>
                </select>
              </div>

              <textarea
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="在此貼上您的資料..."
                className="w-full h-48 rounded-lg border-gray-300 border p-3 text-sm font-mono focus:ring-2 focus:ring-indigo-500 outline-none resize-none"
              />

              <div className="flex gap-3">
                <button 
                  onClick={() => setIsImportModalOpen(false)}
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50"
                >
                  取消
                </button>
                <button 
                  onClick={handleBulkImport}
                  disabled={isSubmitting || !importText.trim()}
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 font-bold"
                >
                  {isSubmitting ? '處理中...' : '確認匯入'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="text-indigo-600" size={28} />
            <h1 className="text-xl font-bold text-gray-900 tracking-tight hidden sm:block">SneakerLog</h1>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button onClick={handleDeleteAllRequest} className="flex items-center gap-2 px-3 py-2 bg-red-50 text-red-600 rounded-lg text-sm font-medium hover:bg-red-100 transition-colors">
              <Trash2 size={16} /> <span className="hidden sm:inline">全部刪除</span>
            </button>
            <div className="h-6 w-px bg-gray-200 mx-1 hidden sm:block"></div>
            <button onClick={() => setIsImportModalOpen(true)} className="flex items-center gap-2 px-3 py-2 bg-green-50 text-green-700 rounded-lg text-sm font-medium hover:bg-green-100 transition-colors">
              <UploadCloud size={16} /> <span className="hidden sm:inline">匯入資料</span>
            </button>
             <button onClick={handleExport} className="flex items-center gap-2 px-3 py-2 bg-indigo-50 text-indigo-700 rounded-lg text-sm font-medium hover:bg-indigo-100 transition-colors">
              <Download size={16} /> <span className="hidden sm:inline">匯出報表</span>
            </button>
            <div className="text-xs text-gray-500 bg-gray-100 px-3 py-1 rounded-full whitespace-nowrap">
              {user ? `ID: ${user.uid.slice(0, 4)}..` : 'Login..'}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Dashboard Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard title="庫存總成本" value={formatCurrency(stats.totalInventoryCost)} icon={Package} colorClass="bg-blue-500" subText={`${stats.stockCount} 雙待售`} />
          <StatCard title="已實現總利潤" value={formatCurrency(stats.totalProfit)} icon={TrendingUp} colorClass={stats.totalProfit >= 0 ? "bg-green-500" : "bg-red-500"} subText={`來自 ${stats.soldCount} 筆交易`} />
          <StatCard title="平均每雙利潤" value={formatCurrency(stats.avgProfit)} icon={BarChart3} colorClass={stats.avgProfit >= 0 ? "bg-emerald-500" : "bg-rose-500"} />
          <StatCard title="總營收 (已售)" value={formatCurrency(stats.totalRevenue)} icon={DollarSign} colorClass="bg-purple-500" />
        </div>

        {/* Charts Section */}
        {shoes.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {hasSales ? (
              <>
                {/* Monthly Trend Chart */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                  <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
                    <BarChart3 size={20} className="text-indigo-600" />
                    每月營收與利潤趨勢
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData.monthlyData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} />
                        <YAxis axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} />
                        <Tooltip 
                          contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} 
                          formatter={(value) => formatCurrency(value)}
                        />
                        <Legend iconType="circle" />
                        <Bar dataKey="revenue" name="總營收" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="profit" name="淨利潤" fill="#10b981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Brand Distribution Chart */}
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                  <h3 className="text-lg font-bold text-gray-800 mb-6 flex items-center gap-2">
                    <PieChartIcon size={20} className="text-indigo-600" />
                    品牌獲利分佈 (Top Brands)
                  </h3>
                  <div className="h-64 w-full flex items-center justify-center">
                    {chartData.brandData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData.brandData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {chartData.brandData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip 
                             contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}}
                             formatter={(value) => formatCurrency(value)}
                          />
                          <Legend iconType="circle" layout="vertical" verticalAlign="middle" align="right" />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="text-gray-400 text-sm">尚無獲利數據</div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="col-span-1 lg:col-span-2 bg-white p-12 rounded-2xl shadow-sm border border-dashed border-gray-300 text-center flex flex-col items-center justify-center">
                <div className="bg-gray-50 p-4 rounded-full mb-3">
                  <BarChart3 className="text-gray-400" size={32} />
                </div>
                <h3 className="text-gray-900 font-bold text-lg">暫無銷售分析</h3>
                <p className="text-gray-500 mt-1 max-w-sm">
                  目前所有的球鞋都在「庫存中」。<br/>
                  試著在下方列表將一雙鞋標記為 <b>售出</b> (點擊庫存中按鈕)，圖表就會自動出現囉！
                </p>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Input Form Section */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 sticky top-24">
              <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                <Plus size={20} className="text-indigo-600" />
                新增進貨 / 交易
              </h2>

              {/* AI Image Upload */}
              <div className="mb-4">
                <label className={`flex items-center justify-center w-full p-4 border-2 border-dashed rounded-xl cursor-pointer transition-all group ${
                  isAnalyzing 
                    ? 'bg-indigo-50 border-indigo-300' 
                    : 'border-indigo-100 hover:bg-indigo-50 hover:border-indigo-300'
                }`}>
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageAnalysis} disabled={isAnalyzing} />
                    <div className="flex flex-col items-center gap-2 text-indigo-600 font-medium">
                        {isAnalyzing ? (
                            <> <Loader2 className="animate-spin" size={24} /> <span className="text-sm">AI 正在分析球鞋特徵...</span> </>
                        ) : (
                            <> <Camera size={24} className="group-hover:scale-110 transition-transform mb-1" /> <span className="text-sm">📸 拍照或上傳圖片辨識 (AI)</span> <span className="text-xs text-indigo-400">自動辨識品牌與款式</span> </>
                        )}
                    </div>
                </label>
              </div>
              
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* ... existing form fields ... */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">品牌</label>
                  {!isCustomBrand ? (
                    <select name="brand" value={PREDEFINED_BRANDS.includes(formData.brand) ? formData.brand : '__custom__'} onChange={handleBrandChange} className="w-full rounded-lg border-gray-300 border p-2.5 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all">
                      {PREDEFINED_BRANDS.map(b => <option key={b} value={b}>{b}</option>)}
                      <option value="__custom__">手動輸入 (Custom)...</option>
                    </select>
                  ) : (
                    <div className="flex gap-2">
                      <input type="text" name="brand" value={formData.brand} onChange={handleChange} placeholder="輸入品牌名稱" autoFocus className="flex-1 rounded-lg border-gray-300 border p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none" />
                      <button type="button" onClick={() => { setIsCustomBrand(false); setFormData(prev => ({...prev, brand: 'Nike'})); }} className="p-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors" title="返回選單">
                        <RotateCcw size={20} />
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">款式名稱 (Model)</label>
                  <input type="text" name="model" required placeholder="例如：AJ1 Chicago" value={formData.model} onChange={handleChange} className="w-full rounded-lg border-gray-300 border p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">尺寸</label>
                    <input type="text" name="size" required placeholder="US 13" value={formData.size} onChange={handleChange} className="w-full rounded-lg border-gray-300 border p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">狀況</label>
                    <select name="condition" value={formData.condition} onChange={handleChange} className="w-full rounded-lg border-gray-300 border p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none">
                      <option value="全新 (Deadstock)">全新 (Deadstock)</option>
                      <option value="二手 (Used)">二手 (Used)</option>
                      <option value="試穿 (VNDS)">試穿 (VNDS)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">進貨日期</label>
                  <input type="date" name="purchaseDate" required value={formData.purchaseDate} onChange={handleChange} className="w-full rounded-lg border-gray-300 border p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">購入成本 (TWD) <span className="text-red-500">*</span></label>
                  <input type="number" name="buyPrice" required min="0" placeholder="輸入成本" value={formData.buyPrice} onChange={handleChange} className="w-full rounded-lg border-gray-300 border p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t border-gray-200"></div>
                  </div>
                  <div className="relative flex justify-center">
                    <span className="bg-white px-2 text-xs text-gray-400">若尚未售出請留空</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">售出價格 (TWD)</label>
                  <input type="number" name="sellPrice" min="0" placeholder="若已售出才填" value={formData.sellPrice} onChange={handleChange} className="w-full rounded-lg border-gray-300 border p-2.5 focus:ring-2 focus:ring-indigo-500 outline-none bg-gray-50" />
                </div>

                <button type="submit" disabled={isSubmitting} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-4 rounded-xl transition-colors shadow-sm disabled:opacity-50 flex justify-center items-center gap-2">
                  {isSubmitting ? '處理中...' : '新增紀錄'}
                </button>
              </form>
            </div>
          </div>

          {/* List Section */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2 mb-4">
              <Tag size={20} className="text-indigo-600" />
              庫存與交易列表
            </h2>

            {shoes.length === 0 ? (
              <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Package className="text-gray-400" size={32} />
                </div>
                <h3 className="text-gray-900 font-medium text-lg">目前沒有紀錄</h3>
                <p className="text-gray-500 mt-1">開始輸入您的第一雙進貨吧！</p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-100 text-xs uppercase text-gray-500 tracking-wider">
                        <th className="p-4 font-semibold">鞋款資訊</th>
                        <th className="p-4 font-semibold text-right">成本/售價</th>
                        <th className="p-4 font-semibold text-right">狀態 / 利潤</th>
                        <th className="p-4 font-semibold text-center w-24">操作</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {shoes.map((shoe) => (
                        <tr key={shoe.id} className="hover:bg-gray-50/80 transition-colors group">
                          {/* Col 1: Info (Edit Mode vs View Mode) */}
                          <td className="p-4">
                            {updatingId === shoe.id ? (
                              <div className="flex flex-col gap-2">
                                <span className="text-xs text-gray-400">{shoe.brand}</span>
                                <input 
                                  name="model" 
                                  value={updateFormData.model} 
                                  onChange={handleUpdateChange}
                                  className="border rounded p-1 text-sm w-full"
                                  placeholder="款式名稱"
                                />
                                <div className="flex gap-2">
                                  <input 
                                    name="size" 
                                    value={updateFormData.size} 
                                    onChange={handleUpdateChange}
                                    className="border rounded p-1 text-xs w-20"
                                    placeholder="尺寸"
                                  />
                                  <select 
                                    name="condition" 
                                    value={updateFormData.condition} 
                                    onChange={handleUpdateChange}
                                    className="border rounded p-1 text-xs"
                                  >
                                    <option value="全新 (Deadstock)">全新</option>
                                    <option value="二手 (Used)">二手</option>
                                    <option value="試穿 (VNDS)">試穿</option>
                                  </select>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col">
                                <span className="font-bold text-gray-800">{shoe.brand} {shoe.model}</span>
                                <div className="flex gap-2 mt-1 text-xs">
                                  <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded">{shoe.size}</span>
                                  <span className={`px-2 py-0.5 rounded ${
                                    shoe.condition.includes('全新') ? 'bg-blue-50 text-blue-600' : 'bg-orange-50 text-orange-600'
                                  }`}>
                                    {shoe.condition.split(' ')[0]}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1 mt-1 text-xs text-gray-400">
                                  <CalendarDays size={12} />
                                  <span>進: {formatDate(shoe.purchaseDate)}</span>
                                  {shoe.status === 'Sold' && <span> | 出: {formatDate(shoe.sellDate)}</span>}
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Col 2: Price (Edit Mode vs View Mode) */}
                          <td className="p-4 text-right">
                            {updatingId === shoe.id ? (
                              <div className="flex flex-col items-end gap-1">
                                <label className="text-xs text-gray-400">成本</label>
                                <input 
                                  type="number"
                                  name="buyPrice" 
                                  value={updateFormData.buyPrice} 
                                  onChange={handleUpdateChange}
                                  className="border rounded p-1 text-sm w-24 text-right"
                                />
                                {shoe.status === 'Sold' && (
                                  <>
                                    <label className="text-xs text-gray-400 mt-1">售價</label>
                                    <input 
                                      type="number"
                                      name="sellPrice" 
                                      value={updateFormData.sellPrice} 
                                      onChange={handleUpdateChange}
                                      className="border rounded p-1 text-sm w-24 text-right"
                                    />
                                    <input 
                                      type="date"
                                      name="sellDate"
                                      value={updateFormData.sellDate}
                                      onChange={handleUpdateChange}
                                      className="border rounded p-1 text-xs w-24 mt-1"
                                    />
                                  </>
                                )}
                              </div>
                            ) : (
                              <div className="flex flex-col text-sm">
                                {shoe.status === 'Sold' ? (
                                  <>
                                    <span className="text-gray-900 font-medium">{formatCurrency(shoe.sellPrice)}</span>
                                    <span className="text-gray-400 text-xs line-through">{formatCurrency(shoe.buyPrice)}</span>
                                  </>
                                ) : (
                                  <span className="text-gray-900 font-medium">{formatCurrency(shoe.buyPrice)}</span>
                                )}
                              </div>
                            )}
                          </td>

                          {/* Col 3: Status / Mark Sold */}
                          <td className="p-4 text-right">
                            {updatingId === shoe.id ? (
                              <span className="text-xs text-gray-400 italic">編輯中...</span>
                            ) : (
                              shoe.status === 'Sold' ? (
                                <span className={`font-bold ${shoe.profit >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                                  {shoe.profit > 0 ? '+' : ''}{formatCurrency(shoe.profit)}
                                </span>
                              ) : (
                                sellingId === shoe.id ? (
                                  <div className="flex flex-col items-end gap-2">
                                    <div className="flex items-center justify-end gap-1">
                                      <input type="number" autoFocus placeholder="售價" className="w-20 p-1 text-sm border rounded" value={sellPriceInput} onChange={(e) => setSellPriceInput(e.target.value)} />
                                      <input type="date" className="w-24 p-1 text-sm border rounded" value={sellDateInput} onChange={(e) => setSellDateInput(e.target.value)} />
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button onClick={() => handleMarkAsSold(shoe)} className="bg-green-500 text-white px-2 py-1 rounded text-xs hover:bg-green-600 flex items-center gap-1">
                                        <CheckCircle2 size={12} /> 確認
                                      </button>
                                      <button onClick={() => { setSellingId(null); setSellPriceInput(''); }} className="bg-gray-200 text-gray-600 px-2 py-1 rounded text-xs hover:bg-gray-300 flex items-center gap-1">
                                        <X size={12} /> 取消
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <button onClick={() => { setSellingId(shoe.id); setSellPriceInput(''); setSellDateInput(getTodayDateString()); }} className="inline-flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3 py-1 rounded-full text-xs font-medium transition-colors">
                                    庫存中 (點此售出)
                                  </button>
                                )
                              )
                            )}
                          </td>

                          {/* Col 4: Actions (Edit/Delete vs Save/Cancel) */}
                          <td className="p-4 text-center">
                            {updatingId === shoe.id ? (
                              <div className="flex justify-center gap-2">
                                <button onClick={() => handleSaveUpdate(shoe)} className="text-green-600 hover:bg-green-50 p-2 rounded-full transition-colors" title="儲存">
                                  <Save size={18} />
                                </button>
                                <button onClick={() => setUpdatingId(null)} className="text-gray-400 hover:bg-gray-50 p-2 rounded-full transition-colors" title="取消">
                                  <X size={18} />
                                </button>
                              </div>
                            ) : (
                              <div className="flex justify-center gap-1">
                                <button onClick={() => handleStartUpdate(shoe)} className="text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 p-2 rounded-full transition-colors" title="編輯詳情">
                                  <Pencil size={18} />
                                </button>
                                <button onClick={() => handleDeleteRequest(shoe.id)} className="text-gray-400 hover:text-red-500 hover:bg-red-50 p-2 rounded-full transition-colors" title="刪除">
                                  <Trash2 size={18} />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}