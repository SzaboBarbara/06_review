import React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Cross2Icon } from '@radix-ui/react-icons'
import clsx from 'clsx'

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}

export function Dialog({ open, onOpenChange, children }: DialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      {children}
    </DialogPrimitive.Root>
  )
}

export function DialogTrigger({ children, ...props }: DialogPrimitive.DialogTriggerProps) {
  return <DialogPrimitive.Trigger {...props}>{children}</DialogPrimitive.Trigger>
}

interface DialogContentProps {
  children: React.ReactNode
  className?: string
  maxWidth?: 'sm' | 'md' | 'lg'
}

export function DialogContent({ children, className, maxWidth = 'md' }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="dialog-overlay">
        <DialogPrimitive.Content
          className={clsx('dialog', className)}
          style={maxWidth === 'sm' ? { maxWidth: '444px' } : undefined}
          onClick={(e) => e.stopPropagation()}
        >
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Overlay>
    </DialogPrimitive.Portal>
  )
}

interface DialogHeaderProps {
  children: React.ReactNode
  showClose?: boolean
}

export function DialogHeader({ children, showClose = true }: DialogHeaderProps) {
  return (
    <div className="dialog-header">
      {children}
      {showClose && (
        <DialogPrimitive.Close className="close-btn">
          <Cross2Icon />
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

export function DialogTitle({ children }: { children: React.ReactNode }) {
  return <DialogPrimitive.Title className="dialog-title">{children}</DialogPrimitive.Title>
}

export function DialogBody({ children }: { children: React.ReactNode }) {
  return <div className="dialog-content">{children}</div>
}

export function DialogFooter({ children }: { children: React.ReactNode }) {
  return <div className="dialog-footer">{children}</div>
}
