// React 18 UMD has no jsx-runtime, so map the automatic runtime onto the global.
import { createElement, Fragment } from "react"

type Props = Record<string, any>

export { Fragment }

export function jsx(type: any, props: Props, key?: string) {
  const { children, ...rest } = props
  if (key !== undefined) rest.key = key
  return children === undefined ? createElement(type, rest) : createElement(type, rest, children)
}

export function jsxs(type: any, props: Props, key?: string) {
  const { children, ...rest } = props
  if (key !== undefined) rest.key = key
  return createElement(type, rest, ...(children as any[]))
}
