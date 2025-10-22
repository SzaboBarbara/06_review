import React from 'react'
import { Button } from './Button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
  DialogFooter,
} from './Dialog'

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

type ShoppingCartProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  cartItems: CartItem[]
  onUpdateQuantity: (itemId: number, quantity: number) => void
  onRemoveItem: (itemId: number) => void
  onClearCart: () => void
  onCheckout: () => void
}

export function ShoppingCart({
  open,
  onOpenChange,
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onCheckout,
}: ShoppingCartProps) {
  const totalPrice = cartItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  )

  const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent maxWidth="md">
        <DialogHeader>
          <DialogTitle>Shopping Cart ({totalItems} items)</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {cartItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--muted)' }}>
              Your cart is empty. Add some products!
            </div>
          ) : (
            <div className="cart-items">
              {cartItems.map((item) => (
                <div key={item.id} className="cart-item">
                  <div className="cart-item-header">
                    <div className="cart-item-info">
                      <h4 className="cart-item-name">{item.product.name}</h4>
                      <p className="cart-item-price">${item.product.price.toFixed(2)} each</p>
                    </div>
                    <button
                      className="remove-btn"
                      onClick={() => onRemoveItem(item.id)}
                      title="Remove from cart"
                    >
                      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                        <path
                          d="M2 4L3.33333 14H12.6667L14 4"
                          stroke="currentColor"
                          strokeWidth="1.33333"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M6.66667 7.33333V11.3333"
                          stroke="currentColor"
                          strokeWidth="1.33333"
                          strokeLinecap="round"
                        />
                        <path
                          d="M9.33333 7.33333V11.3333"
                          stroke="currentColor"
                          strokeWidth="1.33333"
                          strokeLinecap="round"
                        />
                        <path
                          d="M3.33333 4H12.6667"
                          stroke="currentColor"
                          strokeWidth="1.33333"
                          strokeLinecap="round"
                        />
                        <path
                          d="M5.33333 1.33333H10.6667"
                          stroke="currentColor"
                          strokeWidth="1.33333"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                  <div className="cart-item-controls">
                    <div className="cart-item-quantity">
                      <button
                        className="quantity-btn"
                        onClick={() => {
                          if (item.quantity === 1) {
                            onRemoveItem(item.id)
                          } else {
                            onUpdateQuantity(item.id, item.quantity - 1)
                          }
                        }}
                      >
                        -
                      </button>
                      <span className="quantity-value">{item.quantity}</span>
                      <button
                        className="quantity-btn"
                        onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
                        disabled={item.quantity >= item.product.stock}
                      >
                        +
                      </button>
                    </div>
                    <div className="cart-item-subtotal">
                      ${(item.product.price * item.quantity).toFixed(2)}
                    </div>
                  </div>
                </div>
              ))}
              <div className="cart-total">
                <span className="cart-total-label">Total:</span>
                <span className="cart-total-value">${totalPrice.toFixed(2)}</span>
              </div>
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          {cartItems.length > 0 && (
            <>
              <Button variant="outline" onClick={onClearCart}>
                Clear Cart
              </Button>
              <Button variant="primary" onClick={onCheckout}>
                Checkout (${totalPrice.toFixed(2)})
              </Button>
            </>
          )}
          {cartItems.length === 0 && (
            <Button variant="primary" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
