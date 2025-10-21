import React from 'react'

interface CardProps {
  children: React.ReactNode
  className?: string
}

export function Card({ children, className }: CardProps) {
  return <div className={`product-card ${className || ''}`}>{children}</div>
}

export function CardHeader({ children }: { children: React.ReactNode }) {
  return <h3>{children}</h3>
}

export function CardContent({ children }: { children: React.ReactNode }) {
  return <div className="product-info">{children}</div>
}

export function CardFooter({ children }: { children: React.ReactNode }) {
  return <div className="product-actions">{children}</div>
}
