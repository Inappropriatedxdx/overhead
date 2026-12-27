import { createContext, useContext } from 'react'

export const Wide = createContext(false)
export const useWide = () => useContext(Wide)
