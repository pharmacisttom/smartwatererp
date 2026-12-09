import Swal from 'sweetalert2';

export async function confirmAction(options: {
  title: string;
  text: string;
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
}): Promise<boolean> {
  const result = await Swal.fire({
    title: options.title,
    text: options.text,
    icon: options.isDanger ? 'warning' : 'question',
    showCancelButton: true,
    confirmButtonColor: options.isDanger ? '#B91C1C' : '#0369A1',
    cancelButtonColor: '#64748B',
    confirmButtonText: options.confirmText ?? 'ยืนยัน',
    cancelButtonText: options.cancelText ?? 'ยกเลิก',
  });
  return result.isConfirmed;
}

export async function showSuccessToast(title: string): Promise<void> {
  await Swal.fire({
    toast: true,
    position: 'top-end',
    icon: 'success',
    title,
    showConfirmButton: false,
    timer: 2200,
    timerProgressBar: true,
  });
}

export async function showErrorDialog(title: string, text: string): Promise<void> {
  await Swal.fire({
    icon: 'error',
    title,
    text,
    confirmButtonColor: '#0369A1',
  });
}
