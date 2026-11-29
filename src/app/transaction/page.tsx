"use client"
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Trash2, Edit, DollarSign, Plus, List, Calendar, Tag, Filter, Upload } from 'react-feather';
import { notifyError, notifySuccess } from "@/lib/ui/notify";
import { useConfirm } from "@/components/common/ConfirmProvider";
import { Button, DataTable, PageHeader, type DataTableColumn, type DataTableAction, type DataTableHandle, type DataTableRequestParams } from "tikin-uai";
import { Card, Container, HStack, Text } from "@chakra-ui/react";
import StatusBadge from "@/components/StatusBadge";
import TransactionSummaryCards from "@/components/transaction/TransactionSummaryCards";
import TransactionFormModal from "@/components/transaction/TransactionFormModal";
import { TRANSACTIONS_CHANGED_EVENT } from "@/components/transaction/QuickEntryDialog";
import TransactionPaymentModal from "@/components/transaction/TransactionPaymentModal";
import TransactionFilterModal from "@/components/transaction/TransactionFilterModal";
import TransactionActiveFiltersBar from "@/components/transaction/TransactionActiveFiltersBar";
import { getTransactionSummary, getTransactions, removeTransaction, getPlannedVsUnplanned } from "@/lib/api/transaction";
import { getCategories } from "@/lib/api/category";
import { getSubcategories } from "@/lib/api/subcategory";
import { getBankAccounts } from "@/lib/api/bank-account";
import type { Transaction, TransactionSummary, TransactionFilters } from "@/lib/types/transaction";
import type { Category } from "@/lib/types/category";
import type { Subcategory } from "@/lib/types/subcategory";
import type { BankAccount } from "@/lib/types/bank-account";
import { useFormatCurrency } from "@/lib/hooks/useFormatCurrency";
import { currentMonthRange, formatDateBR, periodFromSearchParams } from "@/lib/utils/date";
import { getErrorMessage } from "@/lib/utils/api-error";
import { isTransfer, transferEnds } from "@/lib/utils/transfer";
import { effectiveAmount, hasPaidDivergence } from "@/lib/utils/effective-amount";

export default function PageTransaction() {
    // useSearchParams opts the page out of static prerendering unless it sits under a boundary.
    return (
        <Suspense fallback={null}>
            <TransactionPageContent />
        </Suspense>
    );
}

function TransactionPageContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    // Period handed over by a link (e.g. the home heatmap's day cells); otherwise the current month.
    const urlPeriod = periodFromSearchParams(searchParams);
    const formatCurrency = useFormatCurrency();
    const confirm = useConfirm();
    const [loading, setLoading] = useState<boolean>(false);

    const [categories, setCategories] = useState<Category[]>([]);
    const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
    const [accounts, setAccounts] = useState<BankAccount[]>([]);
    const [summary, setSummary] = useState<TransactionSummary | null>(null);
    const [plannedVsUnplanned, setPlannedVsUnplanned] = useState<{ month: string; planned: { total: number; count: number }; unplanned: { total: number; count: number } } | null>(null);

    const [formModalOpen, setFormModalOpen] = useState<boolean>(false);
    const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
    const [paymentTarget, setPaymentTarget] = useState<Transaction | null>(null);

    const [filters, setFilters] = useState<TransactionFilters>(() => urlPeriod ?? currentMonthRange());
    const [filterModalOpen, setFilterModalOpen] = useState<boolean>(false);

    const tableRef = useRef<DataTableHandle>(null);

    async function loadRelatedData() {
        const [categoriesResponse, subcategoriesResponse, accountsResponse] = await Promise.all([
            getCategories({ page: 1, pageSize: 100 }),
            getSubcategories({ page: 1, pageSize: 100 }),
            getBankAccounts({ page: 1, pageSize: 100 }),
        ]);
        setCategories(categoriesResponse.data);
        setSubcategories(subcategoriesResponse.data);
        setAccounts(accountsResponse.data);
    }

    async function loadSummary() {
        try {
            const [summaryData, plannedData] = await Promise.all([
                getTransactionSummary(filters),
                filters.from ? getPlannedVsUnplanned(filters.from.split('-').slice(0, 2).join('-')) : null,
            ]);
            setSummary(summaryData);
            if (plannedData) {
                setPlannedVsUnplanned(plannedData);
            }
        } catch (error) {
            // summary is a secondary indicator; failing to load it shouldn't block the page
        }
    }

    const loadTransactions = useCallback(
        (params: DataTableRequestParams) => getTransactions({
            ...params,
            from: filters.from,
            to: filters.to,
            category_id: filters.category_id,
            filters: {
                ...params.filters,
                ...(filters.type && { type: filters.type }),
                ...(filters.account_id && { account_id: filters.account_id }),
                ...(filters.subcategory_id && { subcategory_id: filters.subcategory_id }),
                ...(filters.is_planned && { is_planned: filters.is_planned }),
            },
        }),
        [filters],
    );

    useEffect(() => {
        loadRelatedData();
    }, []);

    // The initializer above also runs during prerender, where "now" is the container's
    // clock (UTC) rather than the user's. They only disagree late in the evening on the
    // last day of a month — when they do, adopt the browser's range and refetch.
    useEffect(() => {
        if (urlPeriod) return;
        const clientRange = currentMonthRange();
        setFilters((current) =>
            current.from === clientRange.from && current.to === clientRange.to
                ? current
                : { ...current, ...clientRange },
        );
        // Mount-only: later URL changes must not override filters the user has edited.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        loadSummary();
    }, [filters]);

    // A transaction saved from the floating button's quick entry shows up without a reload.
    useEffect(() => {
        window.addEventListener(TRANSACTIONS_CHANGED_EVENT, handleSaved);
        return () => window.removeEventListener(TRANSACTIONS_CHANGED_EVENT, handleSaved);
        // handleSaved closes over `filters` through loadSummary, so re-register when they change.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filters]);

    function categoryName(subcategoryId: string | null) {
        const sub = subcategories.find((s) => s.id === subcategoryId);
        if (!sub) return "N/A";
        return categories.find((c) => c.id === sub.categoryId)?.name ?? "N/A";
    }

    function subcategoryName(subcategoryId: string | null) {
        return subcategories.find((s) => s.id === subcategoryId)?.name ?? "N/A";
    }

    function accountName(accountId: string) {
        return accounts.find((a) => a.id === accountId)?.description ?? "N/A";
    }

    function openCreate() {
        setEditingTransaction(null);
        setFormModalOpen(true);
    }

    function edit(item: Transaction) {
        setEditingTransaction(item);
        setFormModalOpen(true);
    }

    async function remove(item: Transaction) {
        const transfer = isTransfer(item);
        const confirmed = await confirm({
            title: "Confirmação",
            // The API deletes both legs of a transfer and reverts both balances.
            text: transfer
                ? "Tem certeza que deseja excluir esta transferência? Ela sai das duas contas."
                : "Tem certeza que deseja excluir esta transação?",
            confirmLabel: "Excluir",
            tone: "danger",
        });
        if (!confirmed) return;

        setLoading(true);
        try {
            await removeTransaction(item.id);
            notifySuccess(transfer ? "Transferência excluída com sucesso!" : "Transação excluída com sucesso!");
            tableRef.current?.refetch();
            loadSummary();
        } catch (error) {
            const message = getErrorMessage(error, "Não foi possível excluir a transação", {
                404: "Transação não encontrada. Ela pode já ter sido excluída.",
            });
            notifyError(message);
            tableRef.current?.refetch();
        } finally {
            setLoading(false);
        }
    }

    function openPayment(item: Transaction) {
        setPaymentTarget(item);
    }

    function handleSaved() {
        tableRef.current?.refetch();
        loadSummary();
    }

    const columns: DataTableColumn<Transaction>[] = [
        {
            key: "name",
            header: "Nome",
            sortable: true,
            render: (row) => (
                <HStack gap={2}>
                    <Text>{row.name}</Text>
                </HStack>
            ),
            width: "200px",
        },
        {
            key: "subcategory_id",
            header: "Categoria",
            render: (row) => isTransfer(row) ? (
                <Text color="text.muted">—</Text>
            ) : (
                <HStack gap={2}>
                    <Text>{categoryName(row.subcategory_id)} - {subcategoryName(row.subcategory_id)}</Text>
                </HStack>
            ),
            width: "200px",
        },
        {
            key: "account_id",
            header: "Conta",
            render: (row) => {
                if (!isTransfer(row)) return accountName(row.account_id);
                const { fromId, toId } = transferEnds(row);
                return `${accountName(fromId)} → ${accountName(toId)}`;
            },
            width: "70px",
        },
        
        {
            key: "due_date",
            header: "Vencimento",
            sortable: true,
            render: (row) => (
                <HStack gap={2}>
                    <Text>{formatDateBR(row.due_date)}</Text>
                </HStack>
            ),
            width: "150px",
        },
        {
            key: "payment_date",
            header: "Data de Pagamento",
            sortable: true,
            render: (row) => (
                <HStack gap={2}>
                    <Text>{formatDateBR(row.payment_date)}</Text>
                </HStack>
            ),
            width: "170px",
        },
        {
            key: "status",
            header: "Status",
            render: (row) => (
                <StatusBadge status={row.payment_date ? "success" : "warning"} variant="surface">
                    {row.payment_date ? "Pago" : "Pendente"}
                </StatusBadge>
            ),
            width: "110px",
        },
        {
            key: "is_planned",
            header: "Intenção",
            sortable: true,
            render: (row) => isTransfer(row) ? (
                <Text color="text.muted">—</Text>
            ) : (
                <StatusBadge status={row.is_planned ? "neutral" : "warning"} variant="surface">
                    {row.is_planned ? "Planejado" : "Impulsivo"}
                </StatusBadge>
            ),
            width: "150px",
        },
        {
            key: "type",
            header: "Tipo",
            sortable: true,
            render: (row) => {
                if (isTransfer(row)) {
                    return <StatusBadge status="info" variant="surface">Transferência</StatusBadge>;
                }
                return (
                    <StatusBadge status={row.type === 'EXPENSE' ? "danger" : "success"} variant="surface">
                        {row.type === 'EXPENSE' ? "Despesa" : "Receita"}
                    </StatusBadge>
                );
            },
            width: "130px",
        },
        {
            // The key is also the sort key sent to the API.
            key: "effective_amount",
            header: "Valor",
            sortable: true,
            render: (row) => (
                <>
                    <Text color={isTransfer(row) ? 'fg' : row.type === 'EXPENSE' ? 'red.solid' : 'green.solid'}>
                        {formatCurrency(effectiveAmount(row))}
                    </Text>
                    {!isTransfer(row) && hasPaidDivergence(row) && (
                        <Text fontSize="xs" color="fg.muted">
                            prev. {formatCurrency(row.amount)}
                        </Text>
                    )}
                </>
            ),
            width: "100px",
        },
    ];

    const actions: DataTableAction<Transaction>[] = [
        {
            label: "Registrar Pagamento",
            icon: <DollarSign size={16} />,
            // Transfers are settled when created; there is nothing to pay.
            isDisabled: (row) => !!row.payment_date || isTransfer(row),
            onClick: openPayment,
        },
        { label: "Editar", icon: <Edit size={16} />, onClick: edit },
        { label: "Excluir", icon: <Trash2 size={16} />, variant: "danger", onClick: remove },
    ];

    return (
        <Container maxW="6xl" py={8}>
            <PageHeader
                title="Transações"
                subtitle="Gerencie suas transações financeiras"
                mb={6}
                actions={
                    <HStack gap={2} flexWrap="wrap">
                        <Button variant="outline" onClick={() => setFilterModalOpen(true)} disabled={loading}>
                            <Filter size={16} />
                            Filtros
                        </Button>
                        <Button variant="outline" onClick={() => router.push("/transaction/import")} disabled={loading}>
                            <Upload size={16} />
                            Importar extrato
                        </Button>
                        <Button colorPalette="primary" onClick={openCreate} disabled={loading}>
                            <Plus size={16} />
                            Nova Transação
                        </Button>
                    </HStack>
                }
            />

            <TransactionActiveFiltersBar
                filters={filters}
                categories={categories}
                subcategories={subcategories}
                accounts={accounts}
                onClear={() => setFilters(currentMonthRange())}
            />

            <TransactionSummaryCards summary={summary} plannedVsUnplanned={plannedVsUnplanned} />

            <Card.Root>
                <Card.Body>
                    <DataTable<Transaction>
                        ref={tableRef}
                        columns={columns}
                        actions={actions}
                        rowKey={(row) => row.id}
                        enableSearch
                        searchPlaceholder="Buscar transações..."
                        emptyMessage="Nenhuma transação encontrada"
                        errorMessage="Não foi possível carregar as transações"
                        onDataLoading={loadTransactions}
                        pageSizeOptions={[5, 10, 25, 50]}
                        height="55vh"
                    />
                </Card.Body>
            </Card.Root>

            <TransactionFormModal
                open={formModalOpen}
                transaction={editingTransaction}
                categories={categories}
                subcategories={subcategories}
                accounts={accounts}
                onClose={() => setFormModalOpen(false)}
                onSaved={handleSaved}
            />

            <TransactionPaymentModal
                transaction={paymentTarget}
                onClose={() => setPaymentTarget(null)}
                onSaved={handleSaved}
            />

            <TransactionFilterModal
                open={filterModalOpen}
                filters={filters}
                defaultFilters={currentMonthRange()}
                categories={categories}
                subcategories={subcategories}
                accounts={accounts}
                onClose={() => setFilterModalOpen(false)}
                onApply={setFilters}
            />
        </Container>
    )
}
