from contextlib import asynccontextmanager
from typing import List

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from database import Product, create_tables, get_db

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


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
