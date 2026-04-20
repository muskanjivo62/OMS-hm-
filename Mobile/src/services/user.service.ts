import { api } from './api';

export interface CreateUserData{
    name : String,
    username :String,
    password :String,
    email? :String,
    phone? :String,
    role :String,
    company?:number |null;
    main_group?:number[];
    state?:number[];
}

export const userService={
    createUser : async (data : CreateUserData)=>{
        return await api.post('/auth/users/create/',data);
    },
    users:async()=>{
        return await api.get('/auth/users/list/');
    },
    removeUser: async (userId: number) => {
        return await api.post(`/auth/users/${userId}/delete/`, {});
    },
    getUserById: async (id: string | number) => {
        return await api.get(`/auth/users/${id}/`);
    },
    updateUser: async (id: string | number, data: any) => {
        return await api.put(`/auth/users/${id}/`, data);
    },
    createScheme: async (data: { scheme_name: string; item_code: string; state_code: string }) => {
        return await api.post('/orders/create-scheme/', data);
    }

}