export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          diff_keys: string[] | null
          id: number
          occurred_at: string
          operation: string
          row_id: string | null
          table_name: string
        }
        Insert: {
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          diff_keys?: string[] | null
          id?: number
          occurred_at?: string
          operation: string
          row_id?: string | null
          table_name: string
        }
        Update: {
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          diff_keys?: string[] | null
          id?: number
          occurred_at?: string
          operation?: string
          row_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      cobrancas: {
        Row: {
          contrato_id: string
          created_at: string | null
          data_pagamento: string | null
          data_vencimento: string
          id: string
          status: string
          valor: number
        }
        Insert: {
          contrato_id: string
          created_at?: string | null
          data_pagamento?: string | null
          data_vencimento: string
          id?: string
          status?: string
          valor: number
        }
        Update: {
          contrato_id?: string
          created_at?: string | null
          data_pagamento?: string | null
          data_vencimento?: string
          id?: string
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "cobrancas_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
        ]
      }
      config_locador: {
        Row: {
          cidade: string | null
          cnpj: string | null
          endereco: string | null
          id: string
          razao_social: string
          responsavel_legal: string | null
          uf: string | null
          updated_at: string
        }
        Insert: {
          cidade?: string | null
          cnpj?: string | null
          endereco?: string | null
          id?: string
          razao_social?: string
          responsavel_legal?: string | null
          uf?: string | null
          updated_at?: string
        }
        Update: {
          cidade?: string | null
          cnpj?: string | null
          endereco?: string | null
          id?: string
          razao_social?: string
          responsavel_legal?: string | null
          uf?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      contratos: {
        Row: {
          caucao: number | null
          created_at: string | null
          data_fim: string
          data_inicio: string
          deleted_at: string | null
          id: string
          locatario_id: string
          moto_id: string
          observacoes: string | null
          status: string
          valor_semanal: number
        }
        Insert: {
          caucao?: number | null
          created_at?: string | null
          data_fim: string
          data_inicio: string
          deleted_at?: string | null
          id?: string
          locatario_id: string
          moto_id: string
          observacoes?: string | null
          status?: string
          valor_semanal: number
        }
        Update: {
          caucao?: number | null
          created_at?: string | null
          data_fim?: string
          data_inicio?: string
          deleted_at?: string | null
          id?: string
          locatario_id?: string
          moto_id?: string
          observacoes?: string | null
          status?: string
          valor_semanal?: number
        }
        Relationships: [
          {
            foreignKeyName: "contratos_locatario_id_fkey"
            columns: ["locatario_id"]
            isOneToOne: false
            referencedRelation: "locatarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_moto_id_fkey"
            columns: ["moto_id"]
            isOneToOne: false
            referencedRelation: "motos"
            referencedColumns: ["id"]
          },
        ]
      }
      lancamentos_financeiros: {
        Row: {
          categoria: string
          contrato_id: string | null
          created_at: string
          created_by: string | null
          data: string
          deleted_at: string | null
          descricao: string
          id: string
          moto_id: string | null
          tipo: string
          valor: number
        }
        Insert: {
          categoria: string
          contrato_id?: string | null
          created_at?: string
          created_by?: string | null
          data?: string
          deleted_at?: string | null
          descricao: string
          id?: string
          moto_id?: string | null
          tipo: string
          valor: number
        }
        Update: {
          categoria?: string
          contrato_id?: string | null
          created_at?: string
          created_by?: string | null
          data?: string
          deleted_at?: string | null
          descricao?: string
          id?: string
          moto_id?: string | null
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_financeiros_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_financeiros_moto_id_fkey"
            columns: ["moto_id"]
            isOneToOne: false
            referencedRelation: "motos"
            referencedColumns: ["id"]
          },
        ]
      }
      locatarios: {
        Row: {
          bairro: string | null
          cep: string | null
          cidade: string | null
          cnh_categoria: string | null
          cnh_numero: string | null
          cnh_validade: string | null
          complemento: string | null
          cpf: string
          created_at: string | null
          deleted_at: string | null
          email: string | null
          endereco: string | null
          id: string
          logradouro: string | null
          nome: string
          numero: string | null
          rg: string | null
          telefone: string | null
          uf: string | null
        }
        Insert: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cnh_categoria?: string | null
          cnh_numero?: string | null
          cnh_validade?: string | null
          complemento?: string | null
          cpf: string
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          logradouro?: string | null
          nome: string
          numero?: string | null
          rg?: string | null
          telefone?: string | null
          uf?: string | null
        }
        Update: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          cnh_categoria?: string | null
          cnh_numero?: string | null
          cnh_validade?: string | null
          complemento?: string | null
          cpf?: string
          created_at?: string | null
          deleted_at?: string | null
          email?: string | null
          endereco?: string | null
          id?: string
          logradouro?: string | null
          nome?: string
          numero?: string | null
          rg?: string | null
          telefone?: string | null
          uf?: string | null
        }
        Relationships: []
      }
      motos: {
        Row: {
          ano: number | null
          chassi: string | null
          created_at: string | null
          deleted_at: string | null
          id: string
          km_atual: number | null
          marca_modelo: string
          placa: string
          renavam: string | null
          status: string
        }
        Insert: {
          ano?: number | null
          chassi?: string | null
          created_at?: string | null
          deleted_at?: string | null
          id?: string
          km_atual?: number | null
          marca_modelo: string
          placa: string
          renavam?: string | null
          status?: string
        }
        Update: {
          ano?: number | null
          chassi?: string | null
          created_at?: string | null
          deleted_at?: string | null
          id?: string
          km_atual?: number | null
          marca_modelo?: string
          placa?: string
          renavam?: string | null
          status?: string
        }
        Relationships: []
      }
      ocorrencias: {
        Row: {
          contrato_id: string | null
          created_at: string | null
          data: string
          descricao: string | null
          id: string
          moto_id: string
          resolvida: boolean | null
          responsavel: string | null
          tipo: string
          valor: number | null
        }
        Insert: {
          contrato_id?: string | null
          created_at?: string | null
          data?: string
          descricao?: string | null
          id?: string
          moto_id: string
          resolvida?: boolean | null
          responsavel?: string | null
          tipo: string
          valor?: number | null
        }
        Update: {
          contrato_id?: string | null
          created_at?: string | null
          data?: string
          descricao?: string | null
          id?: string
          moto_id?: string
          resolvida?: boolean | null
          responsavel?: string | null
          tipo?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ocorrencias_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ocorrencias_moto_id_fkey"
            columns: ["moto_id"]
            isOneToOne: false
            referencedRelation: "motos"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vistoria_fotos: {
        Row: {
          created_at: string | null
          id: string
          legenda: string | null
          storage_path: string
          vistoria_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          legenda?: string | null
          storage_path: string
          vistoria_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          legenda?: string | null
          storage_path?: string
          vistoria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vistoria_fotos_vistoria_id_fkey"
            columns: ["vistoria_id"]
            isOneToOne: false
            referencedRelation: "vistorias"
            referencedColumns: ["id"]
          },
        ]
      }
      vistorias: {
        Row: {
          banco_ok: boolean | null
          carenagem_ok: boolean | null
          checklist_notas: string | null
          ciencia_locatario: boolean | null
          contrato_id: string
          created_at: string | null
          data: string
          farol_ok: boolean | null
          freios_ok: boolean | null
          id: string
          km: number | null
          nivel_combustivel: string | null
          observacoes: string | null
          painel_ok: boolean | null
          pneus_ok: boolean | null
          retrovisores_ok: boolean | null
          tipo: string
        }
        Insert: {
          banco_ok?: boolean | null
          carenagem_ok?: boolean | null
          checklist_notas?: string | null
          ciencia_locatario?: boolean | null
          contrato_id: string
          created_at?: string | null
          data?: string
          farol_ok?: boolean | null
          freios_ok?: boolean | null
          id?: string
          km?: number | null
          nivel_combustivel?: string | null
          observacoes?: string | null
          painel_ok?: boolean | null
          pneus_ok?: boolean | null
          retrovisores_ok?: boolean | null
          tipo: string
        }
        Update: {
          banco_ok?: boolean | null
          carenagem_ok?: boolean | null
          checklist_notas?: string | null
          ciencia_locatario?: boolean | null
          contrato_id?: string
          created_at?: string | null
          data?: string
          farol_ok?: boolean | null
          freios_ok?: boolean | null
          id?: string
          km?: number | null
          nivel_combustivel?: string | null
          observacoes?: string | null
          painel_ok?: boolean | null
          pneus_ok?: boolean | null
          retrovisores_ok?: boolean | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "vistorias_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_fluxo_caixa: {
        Args: { _fim: string; _inicio: string }
        Returns: {
          categoria: string
          contrato_id: string
          data: string
          descricao: string
          moto_id: string
          origem: string
          origem_id: string
          tipo: string
          valor: number
        }[]
      }
      get_saldo_caixa: { Args: { _ate?: string }; Returns: number }
      has_app_access: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      soft_delete: {
        Args: { _id: string; _table: unknown }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "staff"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "staff"],
    },
  },
} as const
