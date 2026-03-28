// CONFIGURAÇÃO FIREBASE
const firebaseConfig = { databaseURL: "https://la-climatizacao-e-eletrica-default-rtdb.firebaseio.com/" };
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

let currentUser = "";
let allOS = [];

// SISTEMA DE LOGIN
function login() {
    currentUser = document.getElementById('user-select').value;
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('main-app').style.display = 'block';
    document.getElementById('user-logged').innerText = `Técnico: ${currentUser}`;
    loadOS();
}

function logout() { location.reload(); }

// NAVEGAÇÃO
function showView(viewId) {
    document.querySelectorAll('.view').forEach(v => v.style.display = 'none');
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    
    document.getElementById('view-' + viewId).style.display = 'block';
    document.getElementById('nav-' + viewId).classList.add('active');
}

// ADICIONAR CAMPOS DE GASTOS
function addGastoField() {
    const container = document.getElementById('gastos-container');
    const div = document.createElement('div');
    div.style.display = "flex";
    div.style.gap = "5px";
    div.style.marginBottom = "8px";
    div.innerHTML = `
        <select class="gasto-tipo">
            <option value="Gasolina">Gasolina</option>
            <option value="Ferramenta">Ferramenta</option>
            <option value="Material">Material</option>
            <option value="Outros">Outros</option>
        </select>
        <input type="number" step="0.01" class="gasto-valor" placeholder="R$ 0,00">
        <button type="button" onclick="this.parentElement.remove()" style="background:red; color:white; border:none; padding:5px 10px; border-radius:5px; cursor:pointer;">X</button>
    `;
    container.appendChild(div);
}

// SALVAR OS NO FIREBASE
document.getElementById('os-form').onsubmit = function(e) {
    e.preventDefault();
    const gastos = [];
    const tipos = document.querySelectorAll('.gasto-tipo');
    const valores = document.querySelectorAll('.gasto-valor');
    
    tipos.forEach((el, i) => {
        if (valores[i].value) {
            gastos.push({ tipo: el.value, valor: parseFloat(valores[i].value) });
        }
    });

    const newOS = {
        id: Math.floor(1000 + Math.random() * 9000), // ID de 4 dígitos
        cliente: document.getElementById('os-cliente').value,
        doc: document.getElementById('os-doc').value,
        contato: document.getElementById('os-contato').value,
        descricao: document.getElementById('os-desc').value,
        valorTotal: parseFloat(document.getElementById('os-total').value),
        tecnico: currentUser,
        data: new Date().toLocaleDateString('pt-BR'),
        status: 'Pendente',
        gastos: gastos
    };

    db.ref('os/' + newOS.id).set(newOS).then(() => {
        alert("Ordem de Serviço gerada com sucesso!");
        this.reset();
        document.getElementById('gastos-container').innerHTML = '';
        showView('dashboard');
    });
};

// CARREGAR DADOS
function loadOS() {
    db.ref('os').on('value', snapshot => {
        const data = snapshot.val();
        allOS = data ? Object.values(data) : [];
        renderTable(allOS);
    });
}

function renderTable(data) {
    const tbody = document.getElementById('os-table-body');
    tbody.innerHTML = '';
    data.slice().reverse().forEach(os => {
        tbody.innerHTML += `
            <tr>
                <td><strong>#${os.id}</strong></td>
                <td>${os.cliente}</td>
                <td>${os.data}</td>
                <td>R$ ${os.valorTotal.toFixed(2)}</td>
                <td><span class="${os.status === 'Pago' ? 'status-paid' : 'status-pending'}">${os.status}</span></td>
                <td>
                    <button onclick="openDetails('${os.id}')" style="cursor:pointer; border:none; background:none; color:var(--primary); font-size:1.1rem;"><i class="fas fa-edit"></i></button>
                </td>
            </tr>
        `;
    });
}

// FILTRO DE PESQUISA
function filterOS() {
    const term = document.getElementById('search-input').value.toLowerCase();
    const filtered = allOS.filter(os => 
        os.cliente.toLowerCase().includes(term) || 
        os.id.toString().includes(term) ||
        os.data.includes(term)
    );
    renderTable(filtered);
}

// DETALHES E FINANCEIRO
function openDetails(id) {
    const os = allOS.find(o => o.id == id);
    const totalGastos = os.gastos ? os.gastos.reduce((a, b) => a + b.valor, 0) : 0;
    const lucro = os.valorTotal - totalGastos;

    document.getElementById('modal-details').innerHTML = `
        <div style="line-height: 1.6">
            <p><strong>Status do Pagamento:</strong> 
                <select onchange="updateStatus('${os.id}', this.value)" style="width: auto; padding: 5px;">
                    <option value="Pendente" ${os.status === 'Pendente' ? 'selected' : ''}>Pendente</option>
                    <option value="Pago" ${os.status === 'Pago' ? 'selected' : ''}>Pago</option>
                </select>
            </p>
            <hr style="margin:10px 0">
            <p><strong>Cliente:</strong> ${os.cliente}</p>
            <p><strong>Doc:</strong> ${os.doc} | <strong>Fone:</strong> ${os.contato}</p>
            <p><strong>Serviço:</strong> ${os.descricao}</p>
            <p><strong>Técnico Responsável:</strong> ${os.tecnico}</p>
            <div style="background:#f8f9fa; padding:10px; border-radius:8px; margin-top:10px;">
                <p>Valor Bruto: <span style="color:blue">R$ ${os.valorTotal.toFixed(2)}</span></p>
                <p>Gastos: <span style="color:red">R$ ${totalGastos.toFixed(2)}</span></p>
                <p><strong>Lucro Líquido: <span style="color:green">R$ ${lucro.toFixed(2)}</span></strong></p>
            </div>
        </div>
    `;
    
    document.getElementById('btn-delete').onclick = () => deleteOS(os.id);
    document.getElementById('btn-pdf').onclick = () => generatePDF(os);
    document.getElementById('os-modal').style.display = 'flex';
}

function updateStatus(id, newStatus) {
    db.ref('os/' + id).update({ status: newStatus });
}

function deleteOS(id) {
    if(confirm("Excluir esta OS permanentemente?")) {
        db.ref('os/' + id).remove();
        closeModal();
    }
}

function closeModal() { document.getElementById('os-modal').style.display = 'none'; }

// GERADOR DE PDF
function generatePDF(os) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.text("LA CLIMATIZAÇÃO & ELÉTRICA", 105, 20, { align: "center" });
    
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Serviços de Ar-condicionado e Elétrica", 105, 27, { align: "center" });
    doc.text(`Técnicos: Lucas Araújo & Antônio Carlos`, 105, 32, { align: "center" });
    
    doc.line(20, 38, 190, 38);
    
    doc.setFont("helvetica", "bold");
    doc.text(`ORDEM DE SERVIÇO Nº: ${os.id}`, 20, 48);
    doc.setFont("helvetica", "normal");
    doc.text(`DATA: ${os.data}`, 150, 48);
    
    doc.text(`CLIENTE: ${os.cliente}`, 20, 60);
    doc.text(`CPF/CNPJ: ${os.doc}`, 20, 67);
    doc.text(`CONTATO: ${os.contato}`, 20, 74);
    
    doc.line(20, 80, 190, 80);
    doc.setFont("helvetica", "bold");
    doc.text("DESCRIÇÃO DO SERVIÇO:", 20, 90);
    doc.setFont("helvetica", "normal");
    const descLines = doc.splitTextToSize(os.descricao, 170);
    doc.text(descLines, 20, 97);
    
    const finalY = 100 + (descLines.length * 7);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`VALOR TOTAL: R$ ${os.valorTotal.toFixed(2)}`, 20, finalY);
    
    doc.setFontSize(10);
    doc.text("__________________________________________", 105, finalY + 40, { align: "center" });
    doc.text("Assinatura do Responsável", 105, finalY + 45, { align: "center" });
    
    doc.save(`OS_${os.id}_${os.cliente.replace(/\s+/g, '_')}.pdf`);
}

// LÓGICA DA CALCULADORA
let calcDisplay = document.getElementById('calc-display');
function toggleCalc() {
    const c = document.getElementById('calculator');
    c.style.display = c.style.display === 'block' ? 'none' : 'block';
}
function press(val) { calcDisplay.value += val; }
function clearCalc() { calcDisplay.value = ''; }
function calculate() {
    try {
        calcDisplay.value = eval(calcDisplay.value.replace('%', '/100'));
    } catch { 
        calcDisplay.value = "Erro";
        setTimeout(clearCalc, 1500);
    }
}

// ABRIR DETALHES E EDITAR GASTOS/STATUS
function openDetails(id) {
    const os = allOS.find(o => o.id == id);
    const totalGastos = os.gastos ? os.gastos.reduce((a, b) => a + b.valor, 0) : 0;
    const lucro = os.valorTotal - totalGastos;

    let gastosHTML = '';
    if (os.gastos && os.gastos.length > 0) {
        os.gastos.forEach((g, index) => {
            gastosHTML += `<li>${g.tipo}: R$ ${g.valor.toFixed(2)}</li>`;
        });
    } else {
        gastosHTML = '<li>Nenhum gasto registrado.</li>';
    }

    document.getElementById('modal-details').innerHTML = `
        <div style="line-height: 1.6">
            <p><strong>Status:</strong> 
                <select id="edit-status" style="width: auto; padding: 5px; font-weight:bold;">
                    <option value="Pendente" ${os.status === 'Pendente' ? 'selected' : ''}>Pendente</option>
                    <option value="Pago" ${os.status === 'Pago' ? 'selected' : ''}>PAGO / FINALIZADO</option>
                </select>
            </p>
            <hr>
            <p><strong>Cliente:</strong> ${os.cliente} | <strong>OS:</strong> #${os.id}</p>
            <p><strong>Serviço:</strong> ${os.descricao}</p>
            
            <div style="background:#f1f3f5; padding:10px; border-radius:8px; margin:10px 0;">
                <p><strong>Gastos Atuais:</strong></p>
                <ul style="margin-left:20px; font-size:0.9rem;">${gastosHTML}</ul>
                <br>
                <p><strong>+ Adicionar Novo Gasto:</strong></p>
                <div style="display:flex; gap:5px; margin-top:5px;">
                    <select id="new-gasto-tipo">
                        <option value="Gasolina">Gasolina</option>
                        <option value="Ferramenta">Ferramenta</option>
                        <option value="Material">Material</option>
                        <option value="Outros">Outros</option>
                    </select>
                    <input type="number" id="new-gasto-valor" placeholder="R$" style="width:80px">
                    <button onclick="saveNewGasto('${os.id}')" style="background:var(--success); color:white; border:none; padding:5px 10px; border-radius:5px; cursor:pointer;">Add</button>
                </div>
            </div>

            <div style="background:#e7f3ff; padding:10px; border-radius:8px;">
                <p>Valor Total: <strong>R$ ${os.valorTotal.toFixed(2)}</strong></p>
                <p>Lucro Atual: <strong style="color:green">R$ ${lucro.toFixed(2)}</strong></p>
            </div>
        </div>
    `;
    
    // Atualiza o status automaticamente ao mudar o select
    document.getElementById('edit-status').onchange = (e) => {
        db.ref('os/' + id).update({ status: e.target.value });
    };

    document.getElementById('btn-delete').onclick = () => deleteOS(os.id);
    document.getElementById('btn-pdf').onclick = () => generatePDF(os);
    document.getElementById('os-modal').style.display = 'flex';
}

// FUNÇÃO PARA SALVAR GASTO DEPOIS DE CRIADO
function saveNewGasto(id) {
    const tipo = document.getElementById('new-gasto-tipo').value;
    const valor = parseFloat(document.getElementById('new-gasto-valor').value);

    if (!valor || valor <= 0) return alert("Digite um valor válido");

    const os = allOS.find(o => o.id == id);
    const novosGastos = os.gastos || [];
    novosGastos.push({ tipo, valor });

    db.ref('os/' + id).update({ gastos: novosGastos }).then(() => {
        alert("Gasto adicionado!");
        openDetails(id); // Recarrega a modal
    });
}