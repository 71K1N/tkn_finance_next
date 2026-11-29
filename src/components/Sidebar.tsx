"use client"
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Activity, CreditCard, DollarSign, Eye, EyeOff, Grid, Home, List, LogOut, Menu, PieChart, ShoppingBag, Target, Users, X } from 'react-feather'
import { Box, Drawer, Flex, IconButton, Portal, Text, Tooltip, useDisclosure } from '@chakra-ui/react'
import { getInitials } from '@/lib/utils/initials'
import { useHideValues } from '@/contexts/HideValuesContext'
import { useAuth } from '@/contexts/AuthContext'
import { APP_VERSION_LABEL } from '@/lib/version'

type NavItem = { href: string; label: string; icon: typeof Home }
type NavSection = { title: string; items: NavItem[] }

const navSections: NavSection[] = [
    {
        title: 'GERAL',
        items: [
            { href: '/', label: 'Home', icon: Home },
            { href: '/transaction', label: 'Transações', icon: DollarSign },
        ],
    },
    {
        title: 'CADASTROS',
        items: [
            { href: '/category', label: 'Categorias', icon: List },
            { href: '/subcategory', label: 'Subcategorias', icon: Grid },
            { href: '/account', label: 'Contas', icon: CreditCard },
            { href: '/budget', label: 'Orçamentos', icon: PieChart },
            { href: '/savings-goal', label: 'Metas de Poupança', icon: Target },
            { href: '/shared-expense-group', label: 'Despesas Compartilhadas', icon: Users },
        ],
    },
    {
        title: 'RELATÓRIOS',
        items: [
            { href: '/financial-health', label: 'Saúde Financeira', icon: Activity },
            { href: '/wishlist', label: 'Lista de Desejos', icon: ShoppingBag },
        ],
    },
]

function BrandHeader({ compact = false }: { compact?: boolean }) {
    return (
        <Flex align="center" gap={2} px={4} py={5}>
            <Box bg="brand.primary" color="white" borderRadius="md" p={2} display="flex" alignItems="center" justifyContent="center">
                <Activity size={18} />
            </Box>
            <Text
                fontWeight="bold"
                color="text.heading"
                fontSize="lg"
                display={compact ? { base: 'block', md: 'none', lg: 'block' } : 'block'}
                _groupHover={compact ? { display: 'block' } : undefined}
            >
                e-TKN Fin Lite
            </Text>
        </Flex>
    )
}

// brand.primary over brand.primary.subtle is 3.57:1 (below WCAG AA), so the active item uses a darker
// shade of the primary scale (lighter in dark mode). Revisit once tikin-uai's text tokens are reviewed (TKN-65).
const ACTIVE_ITEM_COLOR = { base: 'primary.700', _dark: 'primary.200' }

function NavLinks({ pathname, onNavigate, compact = false }: { pathname: string; onNavigate?: () => void; compact?: boolean }) {
    const labelDisplay = compact ? { base: 'block', md: 'none', lg: 'block' } : 'block'
    const labelGroupHover = compact ? { display: 'block' } : undefined

    return (
        <Box px={3}>
            {navSections.map((section) => (
                <Box key={section.title} mb={4}>
                    <Text
                        fontSize="xs"
                        fontWeight="semibold"
                        color="text.body"
                        textTransform="uppercase"
                        letterSpacing="wide"
                        px={2}
                        mb={2}
                        display={labelDisplay}
                        _groupHover={labelGroupHover}
                    >
                        {section.title}
                    </Text>
                    <Box>
                        {section.items.map(({ href, label, icon: Icon }) => {
                            const active = pathname === href
                            return (
                                <Link key={href} href={href} onClick={onNavigate}>
                                    <Flex
                                        align="center"
                                        gap={2}
                                        px={2}
                                        py={2}
                                        mb={1}
                                        borderRadius="md"
                                        color={active ? ACTIVE_ITEM_COLOR : 'text.body'}
                                        bg={active ? 'brand.primary.subtle' : 'transparent'}
                                        _hover={{ color: active ? ACTIVE_ITEM_COLOR : 'text.heading' }}
                                    >
                                        <Icon size={18} />
                                        <Text fontSize="sm" display={labelDisplay} _groupHover={labelGroupHover}>{label}</Text>
                                    </Flex>
                                </Link>
                            )
                        })}
                    </Box>
                </Box>
            ))}
        </Box>
    )
}

function HideValuesToggle({ compact = false }: { compact?: boolean }) {
    const { hidden, toggle } = useHideValues()
    const labelDisplay = compact ? { base: 'block', md: 'none', lg: 'block' } : 'block'
    const labelGroupHover = compact ? { display: 'block' } : undefined

    return (
        <Box px={3} mb={2}>
            <Flex
                as="button"
                onClick={toggle}
                align="center"
                gap={2}
                px={2}
                py={2}
                w="full"
                borderRadius="md"
                color="text.body"
                _hover={{ color: 'text.heading' }}
            >
                {hidden ? <Eye size={18} /> : <EyeOff size={18} />}
                <Text fontSize="sm" display={labelDisplay} _groupHover={labelGroupHover}>
                    {hidden ? 'Mostrar valores' : 'Ocultar valores'}
                </Text>
            </Flex>
        </Box>
    )
}

function UserFooter({ compact = false }: { compact?: boolean }) {
    const { user, logout } = useAuth()
    const labelDisplay = compact ? { base: 'block', md: 'none', lg: 'block' } : 'block'
    const labelGroupHover = compact ? { display: 'block' } : undefined

    return (
        <Box px={3} py={3} mt="auto" borderTop="1px solid" borderColor="sidebar.border">
            <Flex align="center" gap={3} px={2} justify={compact ? { base: 'center', lg: 'flex-start' } : 'flex-start'} _groupHover={compact ? { justifyContent: 'flex-start' } : undefined}>
                {user && (
                    <Flex
                        flexShrink={0}
                        align="center"
                        justify="center"
                        w={9}
                        h={9}
                        borderRadius="full"
                        bg="brand.primary.subtle"
                        color="brand.primary"
                        fontSize="xs"
                        fontWeight="bold"
                    >
                        {getInitials(user.name, user.email)}
                    </Flex>
                )}
                {user && (
                    <Box flex="1" minW={0} display={labelDisplay} _groupHover={labelGroupHover}>
                        <Text fontSize="sm" fontWeight="bold" color="text.heading" truncate>{user.name || user.email}</Text>
                        {user.name && <Text fontSize="xs" color="text.body" truncate>{user.email}</Text>}
                    </Box>
                )}
                <Box display={labelDisplay} _groupHover={labelGroupHover} flexShrink={0}>
                    <Tooltip.Root openDelay={200}>
                        <Tooltip.Trigger asChild>
                            <IconButton aria-label="Sair" variant="ghost" size="sm" color="text.body" _hover={{ color: 'text.heading' }} onClick={logout}>
                                <LogOut size={18} />
                            </IconButton>
                        </Tooltip.Trigger>
                        <Portal>
                            <Tooltip.Positioner>
                                <Tooltip.Content>Sair</Tooltip.Content>
                            </Tooltip.Positioner>
                        </Portal>
                    </Tooltip.Root>
                </Box>
            </Flex>
            <Text fontSize="xs" color="text.body" px={2} mt={2} display={labelDisplay} _groupHover={labelGroupHover}>
                v{APP_VERSION_LABEL}
            </Text>
        </Box>
    )
}

export default function Sidebar() {
    const pathname = usePathname()
    const { open, onOpen, onClose } = useDisclosure()
    const { hidden, toggle } = useHideValues()

    return (
        <>
            <Box
                as="aside"
                role="group"
                className="group"
                position="fixed"
                top={0}
                left={0}
                h="100vh"
                w={{ base: 'sidebar-mini', lg: 'sidebar' }}
                bg="sidebar.bg"
                borderRight="1px solid"
                borderColor="sidebar.border"
                display={{ base: 'none', md: 'flex' }}
                flexDirection="column"
                overflowX="hidden"
                zIndex="docked"
                transition="width 0.2s ease"
                _hover={{ w: 'sidebar' }}
            >
                <BrandHeader compact />
                <Box flex="1" minH={0} overflowY="auto" overflowX="hidden">
                    <NavLinks pathname={pathname} compact />
                    <HideValuesToggle compact />
                </Box>
                <UserFooter compact />
            </Box>

            <Flex
                display={{ base: 'flex', md: 'none' }}
                align="center"
                justify="space-between"
                position="sticky"
                top={0}
                zIndex="docked"
                bg="sidebar.bg"
                borderBottom="1px solid"
                borderColor="sidebar.border"
                px={2}
                py={2}
            >
                <Flex align="center" gap={2} px={2}>
                    <Box bg="brand.primary" color="white" borderRadius="md" p={1.5} display="flex" alignItems="center" justifyContent="center">
                        <Activity size={16} />
                    </Box>
                    <Text fontWeight="bold" color="text.heading">e-TKN Fin Lite</Text>
                </Flex>
                <Flex align="center" gap={1}>
                    <IconButton aria-label={hidden ? 'Mostrar valores' : 'Ocultar valores'} variant="ghost" onClick={toggle}>
                        {hidden ? <Eye size={20} /> : <EyeOff size={20} />}
                    </IconButton>
                    <IconButton aria-label="Abrir menu" variant="ghost" onClick={onOpen}>
                        <Menu size={20} />
                    </IconButton>
                </Flex>
            </Flex>

            <Drawer.Root open={open} onOpenChange={(details) => (details.open ? onOpen() : onClose())} placement="start">
                <Drawer.Backdrop />
                <Drawer.Positioner>
                    <Drawer.Content bg="sidebar.bg" maxW="sidebar">
                        <Flex justify="space-between" align="center">
                            <BrandHeader />
                            <Drawer.CloseTrigger asChild>
                                <IconButton aria-label="Fechar menu" variant="ghost" mr={2}>
                                    <X size={20} />
                                </IconButton>
                            </Drawer.CloseTrigger>
                        </Flex>
                        <Drawer.Body px={0} display="flex" flexDirection="column">
                            <NavLinks pathname={pathname} onNavigate={onClose} />
                            <UserFooter />
                        </Drawer.Body>
                    </Drawer.Content>
                </Drawer.Positioner>
            </Drawer.Root>
        </>
    )
}
