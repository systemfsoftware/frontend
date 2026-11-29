import { Atom } from '@systemfsoftware/effect-atom'
import { Schema } from 'effect'
import { Rpc, RpcGroup } from 'effect/rpc'
import { RpcClientError } from 'effect/rpc/RpcClientError'
import { describe, expect, it } from 'tstyche'

const Group = RpcGroup.make(
  Rpc.make('getUser', {
    payload: Schema.Struct({ id: Schema.FiniteFromString }),
    success: Schema.Struct({ id: Schema.Finite, name: Schema.String }),
  }),
  Rpc.make('createUser', {
    payload: Schema.Struct({ name: Schema.String }),
    success: Schema.Struct({ id: Schema.Finite, name: Schema.String }),
  }),
)

type Client = Atom.Rpc.AtomRpcClient<'Self', 'id', RpcGroup.Rpcs<typeof Group>>
declare const client: Client
declare const userWrite: Atom.WriteContext<
  Atom.AsyncResult.Result<{ readonly id: number; readonly name: string }, RpcClientError>
>

describe('Atom.Rpc query and mutation', () => {
  it('Should_AcceptThatTagsPayloadAndRefuseAnotherTagsPayload_When_QueryIsCalled', () => {
    expect(client.query).type.toBeCallableWith('getUser', { id: 1 })
    expect(client.query).type.not.toBeCallableWith('getUser', { name: 'x' })
    expect(client.query).type.toBeCallableWith('createUser', { name: 'x' })
    expect(client.query).type.not.toBeCallableWith('createUser', { id: 1 })
  })

  it('Should_AcceptThatTagsPayloadAndRefuseAnotherTagsPayload_When_MutationIsCalled', () => {
    expect(client.mutation('getUser').write).type.toBeCallableWith(userWrite, { payload: { id: 1 } })
    expect(client.mutation('getUser').write).type.not.toBeCallableWith(userWrite, { payload: { name: 'x' } })
    expect(client.mutation('createUser').write).type.toBeCallableWith(userWrite, { payload: { name: 'x' } })
    expect(client.mutation('createUser').write).type.not.toBeCallableWith(userWrite, { payload: { id: 1 } })
  })
})
