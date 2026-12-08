import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getOrderById,
  updateOrderStatus,
  updateOrderTracking,
  updatePaymentStatus,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/orders";
import { formatARS } from "@/lib/format";
import { sendShippingNotificationEmail } from "@/lib/email";
import { isAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!(await isAdmin())) redirect("/admin/login");

  const { id } = await params;

  const order = await getOrderById(id);

  if (!order) {
    return (
      <main className="mx-auto max-w-4xl p-6">
        <h1 className="text-2xl font-bold text-gray-900">Pedido no encontrado</h1>
        <Link
          href="/admin/orders"
          className="mt-4 inline-block text-blue-600 hover:underline"
        >
          ← Volver a pedidos
        </Link>
      </main>
    );
  }

  async function handleUpdateStatus(formData: FormData) {
    "use server";

    if (!(await isAdmin())) redirect("/admin/login");

    if (!order) {
      throw new Error("Pedido no encontrado");
    }

    const orderId = formData.get("order_id") as string;
    const newStatus = formData.get("status") as OrderStatus;
    const trackingCode = (formData.get("tracking_code") as string || "").trim();

    if (trackingCode) {
      await updateOrderTracking(orderId, trackingCode);
    }
    await updateOrderStatus(orderId, newStatus);

    if (newStatus === "shipped" && trackingCode) {
      const shippingMethod =
        (order.metadata as { shipping_method?: string } | null)?.shipping_method ?? null;
      try {
        await sendShippingNotificationEmail({
          to: order.customer_email,
          orderId: order.id,
          orderNumber: order.order_number || null,
          customerName: order.customer_name,
          trackingCode,
          shippingMethod,
        });
        console.log("[admin/orders] Shipping notification triggered for order:", order.id);
      } catch (err) {
        console.error("[admin/orders] Error sending shipping notification:", err);
      }
    }

    redirect(`/admin/orders/${orderId}`);
  }

  async function handleUpdatePayment(formData: FormData) {
    "use server";

    if (!(await isAdmin())) redirect("/admin/login");

    const orderId = formData.get("order_id") as string;
    const newPaymentStatus = formData.get("payment_status") as PaymentStatus;
    const paymentRef = formData.get("payment_reference") as string;

    await updatePaymentStatus(
      orderId,
      newPaymentStatus,
      paymentRef || undefined
    );
    redirect(`/admin/orders/${orderId}`);
  }

  const date = new Date(order.created_at).toLocaleString("es-AR", {
    dateStyle: "long",
    timeStyle: "short",
  });

  return (
    <main className="mx-auto max-w-4xl p-6">
      <div className="mb-6">
        <Link
          href="/admin/orders"
          className="text-sm text-blue-600 hover:underline"
        >
          ← Volver a pedidos
        </Link>
      </div>

      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Pedido #{order.id.slice(0, 8)}</h1>
        <Link
          href={`/admin/orders/${order.id}/enviar`}
          className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
        >
          📦 Generar envío
        </Link>
      </div>
      <p className="mt-1 text-sm text-gray-500">{date}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Información del cliente */}
        <div className="rounded-lg border bg-white p-5">
          <h2 className="font-semibold text-gray-800">Cliente</h2>
          <div className="mt-3 space-y-2 text-sm text-gray-700">
            <p>
              <span className="font-medium text-gray-900">Nombre:</span>{" "}
              {order.customer_name}
            </p>
            <p>
              <span className="font-medium text-gray-900">Email:</span>{" "}
              {order.customer_email}
            </p>
            {order.customer_phone && (
              <p>
                <span className="font-medium text-gray-900">Teléfono:</span>{" "}
                {order.customer_phone}
              </p>
            )}
          </div>
        </div>

        {/* Dirección de envío */}
        <div className="rounded-lg border bg-white p-5">
          <h2 className="font-semibold text-gray-800">Dirección de envío</h2>
          {order.shipping_address ? (
            <div className="mt-3 space-y-1 text-sm text-gray-700">
              <p>{order.shipping_address.street}</p>
              <p>
                {order.shipping_address.city}
                {order.shipping_address.state &&
                  `, ${order.shipping_address.state}`}
              </p>
              {order.shipping_address.zip && <p>{order.shipping_address.zip}</p>}
              <p>{order.shipping_address.country}</p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-gray-500">No especificada</p>
          )}
        </div>
      </div>

      {/* Items del pedido */}
      <div className="mt-6 rounded-lg border bg-white p-5">
        <h2 className="font-semibold text-gray-800">Productos</h2>
        <div className="mt-3 overflow-hidden rounded-lg border">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-2 text-left text-sm font-semibold text-gray-600">
                  Producto
                </th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-600">
                  Precio
                </th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-600">
                  Cantidad
                </th>
                <th className="px-4 py-2 text-right text-sm font-semibold text-gray-600">
                  Subtotal
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {order.order_items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-2 text-sm text-gray-700">
                    {item.product_name_snapshot}
                  </td>
                  <td className="px-4 py-2 text-right text-sm text-gray-700">
                    $ {formatARS(item.unit_price)}
                  </td>
                  <td className="px-4 py-2 text-right text-sm text-gray-700">
                    {item.quantity}
                  </td>
                  <td className="px-4 py-2 text-right text-sm font-medium text-gray-900">
                    $ {formatARS(item.line_total)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-gray-50">
              <tr>
                <td
                  colSpan={3}
                  className="px-4 py-2 text-right text-sm font-semibold text-gray-900"
                >
                  Total:
                </td>
                <td className="px-4 py-2 text-right text-sm font-bold text-gray-900">
                  $ {formatARS(order.total_amount)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Notas */}
      {order.notes && (
        <div className="mt-6 rounded-lg border bg-white p-5">
          <h2 className="font-semibold text-gray-800">Notas</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">
            {order.notes}
          </p>
        </div>
      )}

      {/* Acciones */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Actualizar estado del pedido */}
        <div className="rounded-lg border bg-white p-5">
          <h2 className="font-semibold text-gray-800">Estado del pedido</h2>
          <form action={handleUpdateStatus} className="mt-3 space-y-3">
            <input type="hidden" name="order_id" value={order.id} />
            <select
              name="status"
              defaultValue={order.status}
              className="w-full rounded-lg border px-3 py-2 text-sm text-gray-900"
            >
              <option value="pending">Pendiente</option>
              <option value="confirmed">Confirmado</option>
              <option value="processing">Procesando</option>
              <option value="shipped">Enviado</option>
              <option value="delivered">Entregado</option>
              <option value="cancelled">Cancelado</option>
              <option value="refunded">Reembolsado</option>
            </select>
            <input
              type="text"
              name="tracking_code"
              placeholder="Código de seguimiento"
              defaultValue={order.tracking_code || ""}
              className="w-full rounded-lg border px-3 py-2 text-sm text-gray-900 placeholder-gray-400"
            />
            <p className="text-xs text-gray-400">
              Si cargás un código y elegís "Enviado", se manda automáticamente el email de seguimiento al cliente.
            </p>
            <button
              type="submit"
              className="w-full rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
            >
              Actualizar estado
            </button>
          </form>
        </div>

        {/* Actualizar estado de pago */}
        <div className="rounded-lg border bg-white p-5">
          <h2 className="font-semibold text-gray-800">Estado de pago</h2>
          <form action={handleUpdatePayment} className="mt-3 space-y-3">
            <input type="hidden" name="order_id" value={order.id} />
            <select
              name="payment_status"
              defaultValue={order.payment_status || "pending"}
              className="w-full rounded-lg border px-3 py-2 text-sm text-gray-900"
            >
              <option value="pending">Pendiente</option>
              <option value="paid">Pagado</option>
              <option value="failed">Fallido</option>
              <option value="refunded">Reembolsado</option>
            </select>
            <input
              type="text"
              name="payment_reference"
              placeholder="Referencia de pago (opcional)"
              defaultValue={order.payment_reference || ""}
              className="w-full rounded-lg border px-3 py-2 text-sm text-gray-900 placeholder-gray-400"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
            >
              Actualizar pago
            </button>
          </form>
        </div>
      </div>

      {/* Información de pago */}
      {order.payment_provider && (
        <div className="mt-6 rounded-lg border bg-white p-5">
          <h2 className="font-semibold text-gray-800">Información de pago</h2>
          <div className="mt-3 space-y-2 text-sm text-gray-700">
            <p>
              <span className="font-medium text-gray-900">Proveedor:</span>{" "}
              {order.payment_provider}
            </p>
            {order.payment_reference && (
              <p>
                <span className="font-medium text-gray-900">Referencia:</span>{" "}
                {order.payment_reference}
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
