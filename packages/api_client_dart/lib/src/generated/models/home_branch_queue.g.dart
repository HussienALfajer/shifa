// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'home_branch_queue.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

HomeBranchQueue _$HomeBranchQueueFromJson(Map<String, dynamic> json) =>
    HomeBranchQueue(
      done: (json['done'] as num).toInt(),
      waiting: (json['waiting'] as num).toInt(),
    );

Map<String, dynamic> _$HomeBranchQueueToJson(HomeBranchQueue instance) =>
    <String, dynamic>{'done': instance.done, 'waiting': instance.waiting};
