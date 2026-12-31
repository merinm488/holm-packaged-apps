import React from 'react'

// This package only renders in the browser. Keep the ref forwarding used by Carbon.
export default function dynamic(load, { loading: Loading = () => null } = {}) {
  const Component = React.lazy(load)
  return React.forwardRef((props, ref) => (
    <React.Suspense fallback={<Loading />}><Component {...props} ref={ref} /></React.Suspense>
  ))
}
