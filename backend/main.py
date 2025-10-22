from contextlib import asynccontextmanager
from typing import List

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from config import settings
from database import Product, CartItem, create_tables, get_db

class ProductCreate(BaseModel): 
    name: str 
    price: float 
    description: str | None = None 
    stock: int 

class ProductResponse(BaseModel): 
    id: int 
    name: str 
    price: float 
    description: str | None
    stock: int 

    class Config:
        from_attributes = True


class CartItemCreate(BaseModel):
    product_id: int
    quantity: int = 1


class CartItemUpdate(BaseModel):
    quantity: int


class CartItemResponse(BaseModel):
    id: int
    product_id: int
    quantity: int
    product: ProductResponse

    class Config:
        from_attributes = True


@asynccontextmanager
async def lifespan(app: FastAPI):
    await create_tables()
    yield


app = FastAPI(title=settings.app_name, lifespan=lifespan)

# Allow requests from the frontend during development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/")
async def root():
    return {"message": "Welcome to FastAPI Template"}


@app.post("/products", response_model=ProductResponse)
async def create_product(product: ProductCreate, db: AsyncSession = Depends(get_db)):
    db_product = Product(name=product.name, price=product.price, description=product.description, stock=product.stock)
    db.add(db_product)
    await db.commit()
    await db.refresh(db_product)
    return db_product


@app.get("/products", response_model=List[ProductResponse])
async def get_products(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Product))
    products = result.scalars().all()
    return products


@app.get("/products/{product_id}", response_model=ProductResponse)
async def get_product(product_id: int, db: AsyncSession = Depends(get_db)):
    product = await db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail=f"Product with id {product_id} not found")
    return product


@app.put("/products/{product_id}", response_model=ProductResponse)
async def update_or_create_product(product_id: int, product_data: ProductCreate, db: AsyncSession = Depends(get_db)):
    """Update an existing product by ID, or create it if it doesn't exist (idempotent PUT)."""
    product = await db.get(Product, product_id)
    
    if not product:
        # Create new product with the specified ID
        product = Product(
            id=product_id,
            name=product_data.name,
            price=product_data.price,
            description=product_data.description,
            stock=product_data.stock
        )
        db.add(product)
    else:
        # Replace all fields
        product.name = product_data.name
        product.price = product_data.price
        product.description = product_data.description
        product.stock = product_data.stock
    
    await db.commit()
    await db.refresh(product)
    return product


@app.patch("/products/{product_id}", response_model=ProductResponse)
async def partial_update_product(product_id: int, product_update: ProductCreate, db: AsyncSession = Depends(get_db)):
    """Partially update an existing product (PATCH only updates, does not create)."""
    product = await db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    # Update only provided fields (for true PATCH you'd use a model with Optional fields)
    update_data = product_update.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(product, field, value)
    
    await db.commit()
    await db.refresh(product)
    return product


@app.delete("/products/{product_id}")
async def delete_product(product_id: int, db: AsyncSession = Depends(get_db)):
    """Delete a product by ID."""
    product = await db.get(Product, product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    await db.delete(product)
    await db.commit()
    return {"message": f"Product {product_id} deleted successfully"}


# ========== Shopping Cart Endpoints ==========

@app.post("/cart", response_model=CartItemResponse)
async def add_to_cart(cart_item: CartItemCreate, db: AsyncSession = Depends(get_db)):
    """Add a product to the cart or update quantity if already in cart."""
    # Check if product exists
    product = await db.get(Product, cart_item.product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    # Check if product has enough stock
    if product.stock < cart_item.quantity:
        raise HTTPException(
            status_code=400, 
            detail=f"Not enough stock. Only {product.stock} units available"
        )
    
    # Check if item already in cart
    result = await db.execute(
        select(CartItem).options(selectinload(CartItem.product)).where(CartItem.product_id == cart_item.product_id)
    )
    existing_item = result.scalar_one_or_none()
    
    if existing_item:
        # Update quantity of existing item
        new_quantity = existing_item.quantity + cart_item.quantity
        # Check if there's enough stock for the additional quantity being added
        if product.stock < cart_item.quantity:
            raise HTTPException(
                status_code=400, 
                detail=f"Not enough stock. Only {product.stock} units available"
            )
        existing_item.quantity = new_quantity
        # Decrease product stock by the additional quantity
        product.stock -= cart_item.quantity
        await db.commit()
        await db.refresh(existing_item, attribute_names=['product'])
        return existing_item
    else:
        # Create new cart item
        new_cart_item = CartItem(
            product_id=cart_item.product_id,
            quantity=cart_item.quantity
        )
        db.add(new_cart_item)
        # Decrease product stock
        product.stock -= cart_item.quantity
        await db.commit()
        await db.refresh(new_cart_item, attribute_names=['product'])
        return new_cart_item


@app.get("/cart", response_model=List[CartItemResponse])
async def get_cart_items(db: AsyncSession = Depends(get_db)):
    """Get all items in the shopping cart."""
    result = await db.execute(
        select(CartItem).options(selectinload(CartItem.product))
    )
    cart_items = result.scalars().all()
    return cart_items


@app.put("/cart/{item_id}", response_model=CartItemResponse)
async def update_cart_item(item_id: int, update_data: CartItemUpdate, db: AsyncSession = Depends(get_db)):
    """Update the quantity of a cart item."""
    result = await db.execute(
        select(CartItem).options(selectinload(CartItem.product)).where(CartItem.id == item_id)
    )
    cart_item = result.scalar_one_or_none()
    if not cart_item:
        raise HTTPException(status_code=404, detail="Cart item not found")
    
    # Check if product has enough stock
    product = await db.get(Product, cart_item.product_id)
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    # Calculate the difference in quantity
    quantity_diff = update_data.quantity - cart_item.quantity
    
    if quantity_diff > 0:
        # Increasing quantity - check if enough stock
        if product.stock < quantity_diff:
            raise HTTPException(
                status_code=400, 
                detail=f"Not enough stock. Only {product.stock} units available"
            )
        product.stock -= quantity_diff
    else:
        # Decreasing quantity - restore stock
        product.stock += abs(quantity_diff)
    
    cart_item.quantity = update_data.quantity
    await db.commit()
    await db.refresh(cart_item, attribute_names=['product'])
    return cart_item


@app.delete("/cart/{item_id}")
async def remove_from_cart(item_id: int, db: AsyncSession = Depends(get_db)):
    """Remove an item from the cart."""
    cart_item = await db.get(CartItem, item_id)
    if not cart_item:
        raise HTTPException(status_code=404, detail="Cart item not found")
    
    # Restore stock when removing from cart
    product = await db.get(Product, cart_item.product_id)
    if product:
        product.stock += cart_item.quantity
    
    await db.delete(cart_item)
    await db.commit()
    return {"message": f"Cart item {item_id} removed successfully"}


@app.delete("/cart")
async def clear_cart(db: AsyncSession = Depends(get_db)):
    """Clear all items from the cart."""
    result = await db.execute(select(CartItem))
    cart_items = result.scalars().all()
    
    # Restore stock for all items
    for item in cart_items:
        product = await db.get(Product, item.product_id)
        if product:
            product.stock += item.quantity
        await db.delete(item)
    
    await db.commit()
    return {"message": "Cart cleared successfully"}


@app.post("/cart/checkout")
async def checkout(db: AsyncSession = Depends(get_db)):
    """Checkout - complete the purchase and clear the cart."""
    result = await db.execute(
        select(CartItem).options(selectinload(CartItem.product))
    )
    cart_items = result.scalars().all()
    
    if not cart_items:
        raise HTTPException(status_code=400, detail="Cart is empty")
    
    # Calculate total
    total_price = sum(item.product.price * item.quantity for item in cart_items)
    total_items = sum(item.quantity for item in cart_items)
    
    # Create order summary
    order_items = [
        {
            "product_id": item.product_id,
            "product_name": item.product.name,
            "quantity": item.quantity,
            "price": item.product.price,
            "subtotal": item.product.price * item.quantity
        }
        for item in cart_items
    ]
    
    # Clear cart (stock is already reduced, so we don't restore it)
    for item in cart_items:
        await db.delete(item)
    
    await db.commit()
    
    return {
        "message": "Checkout successful",
        "total_items": total_items,
        "total_price": total_price,
        "order_items": order_items
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
