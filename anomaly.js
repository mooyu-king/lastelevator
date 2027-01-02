const count=document.getElementById('ae-count')
const choices=document.querySelectorAll('[name="ae-outcome"]')
function update(){
  const n=Number(count.value)
  document.getElementById('ae-total').value=n+' / 15'
  const won=choices[0].checked
  document.getElementById('ae-check').textContent=!won?
    'Ride lost. The count shows who boarded. You still need to win the descent for Dispatcher or Roll Call.':
    n===15?'Full rescue. A win with all 15 meets the Roll Call condition. Check your badges in Roblox.':
    'A recorded win meets the Dispatcher condition. You needed '+(15-n)+' more '+(n===14?'passenger':'passengers')+' for Roll Call.'
}
count.addEventListener('input',update)
for(const b of choices)b.addEventListener('change',update)
update()
