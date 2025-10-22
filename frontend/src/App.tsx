import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { PlusIcon } from '@radix-ui/react-icons'
import { Button } from './components/Button'
import { Input, Textarea } from './components/Input'
import { Card, CardHeader, CardContent, CardFooter } from './components/Card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from './components/Dialog'
import { ShoppingCart } from './components/ShoppingCart'

type Product = {
  id: number
  name: string
  price: number
  description?: string
  stock: number
}

type CartItem = {
  id: number
  product_id: number
  quantity: number
  product: Product
}

type DialogType = 'add' | 'edit' | 'details' | 'delete' | null

export default function App() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dialogType, setDialogType] = useState<DialogType>(null)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [formData, setFormData] = useState({ name: '', price: '', description: '', stock: '' })
  const [cartItems, setCartItems] = useState<CartItem[]>([])
  const [cartOpen, setCartOpen] = useState(false)

  async function loadProducts() {
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get<Product[]>('http://localhost:8000/products')
      setProducts(res.data)
    } catch (err: any) {
      setError(err.message || 'Failed to load products')
    } finally {
      setLoading(false)
    }
  }

  async function loadCart() {
    try {
      const res = await axios.get<CartItem[]>('http://localhost:8000/cart')
      setCartItems(res.data)
    } catch (err: any) {
      console.error('Failed to load cart:', err)
    }
  }

  useEffect(() => {
    loadProducts()
    loadCart()
  }, [])

  function openDialog(type: DialogType, product?: Product) {
    setDialogType(type)
    setSelectedProduct(product || null)
    if (type === 'add') {
      setFormData({ name: '', price: '', description: '', stock: '' })
    } else if (type === 'edit' && product) {
      setFormData({
        name: product.name,
        price: String(product.price),
        description: product.description || '',
        stock: String(product.stock),
      })
    }
  }

  function closeDialog() {
    setDialogType(null)
    setSelectedProduct(null)
    setFormData({ name: '', price: '', description: '', stock: '' })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    try {
      const payload = {
        name: formData.name,
        price: parseFloat(formData.price),
        description: formData.description || null,
        stock: parseInt(formData.stock, 10),
      }

      if (dialogType === 'add') {
        await axios.post('http://localhost:8000/products', payload)
      } else if (dialogType === 'edit' && selectedProduct) {
        await axios.put(`http://localhost:8000/products/${selectedProduct.id}`, payload)
      }

      closeDialog()
      loadProducts()
    } catch (err: any) {
      setError(err.message || 'Failed to save product')
    }
  }

  async function handleDelete() {
    if (!selectedProduct) return
    try {
      await axios.delete(`http://localhost:8000/products/${selectedProduct.id}`)
      closeDialog()
      loadProducts()
    } catch (err: any) {
      setError(err.message || 'Failed to delete product')
    }
  }

  async function addToCart(productId: number) {
    try {
      await axios.post('http://localhost:8000/cart', {
        product_id: productId,
        quantity: 1,
      })
      await loadCart()
      // Update stock locally without full refresh
      setProducts(products.map(p => 
        p.id === productId ? { ...p, stock: p.stock - 1 } : p
      ))
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Failed to add to cart')
      setTimeout(() => setError(null), 3000)
    }
  }

  async function updateCartQuantity(itemId: number, quantity: number) {
    try {
      // Find the cart item to get current quantity
      const cartItem = cartItems.find(item => item.id === itemId)
      if (!cartItem) return
      
      const quantityDiff = quantity - cartItem.quantity
      
      await axios.put(`http://localhost:8000/cart/${itemId}`, { quantity })
      await loadCart()
      
      // Update stock locally
      setProducts(products.map(p => 
        p.id === cartItem.product_id ? { ...p, stock: p.stock - quantityDiff } : p
      ))
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Failed to update cart')
      setTimeout(() => setError(null), 3000)
    }
  }

  async function removeFromCart(itemId: number) {
    try {
      // Find the cart item to restore its quantity
      const cartItem = cartItems.find(item => item.id === itemId)
      if (!cartItem) return
      
      await axios.delete(`http://localhost:8000/cart/${itemId}`)
      await loadCart()
      
      // Restore stock locally
      setProducts(products.map(p => 
        p.id === cartItem.product_id ? { ...p, stock: p.stock + cartItem.quantity } : p
      ))
    } catch (err: any) {
      setError(err.message || 'Failed to remove from cart')
      setTimeout(() => setError(null), 3000)
    }
  }

  async function clearCart() {
    try {
      await axios.delete('http://localhost:8000/cart')
      
      // Restore all stock locally
      const updatedProducts = products.map(p => {
        const cartItem = cartItems.find(item => item.product_id === p.id)
        return cartItem ? { ...p, stock: p.stock + cartItem.quantity } : p
      })
      setProducts(updatedProducts)
      
      await loadCart()
    } catch (err: any) {
      setError(err.message || 'Failed to clear cart')
      setTimeout(() => setError(null), 3000)
    }
  }

  async function handleCheckout() {
    try {
      const response = await axios.post('http://localhost:8000/cart/checkout')
      const orderData = response.data
      
      // Show success message
      alert(
        `Checkout Successful!\n\n` +
        `Total Items: ${orderData.total_items}\n` +
        `Total Price: $${orderData.total_price.toFixed(2)}\n\n` +
        `Thank you for your purchase!`
      )
      
      // Close cart and refresh
      setCartOpen(false)
      await loadCart()
      await loadProducts()
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Failed to checkout')
      setTimeout(() => setError(null), 3000)
    }
  }

  const totalCartItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <div className="app">
      <div className="header">
        <h1>Product Management</h1>
      </div>

      <div className="toolbar">
        <input type="text" placeholder="Search products..." className="search-input" />
        <Button variant="primary" onClick={() => openDialog('add')}>
          <PlusIcon />
          Add Product
        </Button>
      </div>

      {loading && <div className="loading">Loading products...</div>}
      {error && <div className="error">{error}</div>}

      {!loading && (
        <div className="products-grid">
          {products.length === 0 && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '40px', color: 'var(--muted)' }}>
              No products found. Click "Add Product" to create one.
            </div>
          )}
          {products.map((p) => (
            <Card key={p.id}>
              <CardHeader>{p.name}</CardHeader>
              <CardContent>
                <p>{p.description || 'No description'}</p>
              </CardContent>
              <div className="product-meta">
                <span className="product-meta-label">Stock: {p.stock}</span>
                <span className="product-meta-value">${p.price.toFixed(2)}</span>
              </div>
              <CardFooter>
                <Button 
                  variant="primary" 
                  size="sm" 
                  onClick={() => addToCart(p.id)}
                  disabled={p.stock === 0}
                  style={{ minWidth: '31.5px', padding: '6px 12px' }}
                  aria-label={p.stock === 0 ? 'Add to cart (out of stock)' : 'Add to cart'}
                  title={p.stock === 0 ? 'Out of stock' : 'Add to cart'}
                >
                  <PlusIcon />
                </Button>
                <Button variant="outline" size="sm" onClick={() => openDialog('details', p)}>
                  View
                </Button>
                <Button variant="outline" size="sm" onClick={() => openDialog('edit', p)}>
                  Edit
                </Button>
                <Button variant="destructive" size="sm" onClick={() => openDialog('delete', p)} style={{ minWidth: '31.5px', padding: '0' }}>
                  {/* Delete icon */}
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                    <path d="M1.75 3.5L2.91667 12.25H11.0833L12.25 3.5" stroke="currentColor" strokeWidth="1.16667" strokeLinecap="round" strokeLinejoin="round"/>
                    <path d="M5.83333 6.41667V9.91667" stroke="currentColor" strokeWidth="1.16667" strokeLinecap="round"/>
                    <path d="M8.16667 6.41667V9.91667" stroke="currentColor" strokeWidth="1.16667" strokeLinecap="round"/>
                    <path d="M2.91667 3.5H11.0833" stroke="currentColor" strokeWidth="1.16667" strokeLinecap="round"/>
                    <path d="M4.66667 1.16667H9.33333" stroke="currentColor" strokeWidth="1.16667" strokeLinecap="round"/>
                  </svg>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogType === 'add' || dialogType === 'edit'} onOpenChange={closeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialogType === 'add' ? 'Add New Product' : 'Edit Product'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <DialogBody>
              <Input
                label="Product Name"
                type="text"
                placeholder="Enter product name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
              <Textarea
                label="Description"
                placeholder="Enter product description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <Input
                  label="Price ($)"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  required
                />
                <Input
                  label="Stock"
                  type="number"
                  placeholder="0"
                  value={formData.stock}
                  onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                  required
                />
              </div>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeDialog}>
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                {dialogType === 'add' ? 'Add Product' : 'Update Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Product Details Dialog */}
      <Dialog open={dialogType === 'details'} onOpenChange={closeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Product Details</DialogTitle>
          </DialogHeader>
          <div className="product-detail-content">
            {selectedProduct && (
              <>
                <h3 className="product-detail-name">{selectedProduct.name}</h3>
                <p className="product-detail-desc">
                  {selectedProduct.description || 'No description available.'}
                </p>
                <div className="product-detail-separator" />
                <div className="product-detail-row">
                  <span className="product-detail-label">Price:</span>
                  <span className="product-detail-value">${selectedProduct.price.toFixed(2)}</span>
                </div>
                <div className="product-detail-row">
                  <span className="product-detail-label">Stock:</span>
                  <span className="product-detail-value">{selectedProduct.stock} units</span>
                </div>
                <div className="product-detail-row">
                  <span className="product-detail-label">Product ID:</span>
                  <span className="product-detail-value">{selectedProduct.id}</span>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={dialogType === 'delete'} onOpenChange={closeDialog}>
        <DialogContent maxWidth="sm">
          <DialogHeader>
            <DialogTitle>Delete Product</DialogTitle>
          </DialogHeader>
          <div className="delete-dialog-content">
            {selectedProduct && (
              <p>
                Are you sure you want to delete "{selectedProduct.name}"? This action cannot be
                undone.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete Product
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Shopping Cart Button - Bottom Left */}
      <button
        className="cart-button"
        onClick={() => setCartOpen(true)}
        title="View Shopping Cart"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor">
          <path
            d="M9 2L7.17 4H3C1.9 4 1 4.9 1 6V18C1 19.1 1.9 20 3 20H21C22.1 20 23 19.1 23 18V6C23 4.9 22.1 4 21 4H16.83L15 2H9Z"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M9 11H15" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {totalCartItems > 0 && <span className="cart-badge">{totalCartItems}</span>}
      </button>

      {/* Shopping Cart Dialog */}
      <ShoppingCart
        open={cartOpen}
        onOpenChange={setCartOpen}
        cartItems={cartItems}
        onUpdateQuantity={updateCartQuantity}
        onRemoveItem={removeFromCart}
        onClearCart={clearCart}
        onCheckout={handleCheckout}
      />
    </div>
  )
}




